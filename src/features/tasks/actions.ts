'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';

const taskSchema = z.object({
  websiteId: z.string().uuid('Select a valid website.'),
  title: z.string().min(2, 'Task title is required.').max(160),
  description: z.string().max(2000).optional(),
  dueDate: z.string().optional(),
});

export type TaskActionState = {
  error?: string;
  success?: string;
};

export async function createTaskAction(
  _prev: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const tenant = await requireTenantContext();
  const parsed = taskSchema.safeParse({
    websiteId: formData.get('websiteId'),
    title: formData.get('title'),
    description: formData.get('description') || undefined,
    dueDate: formData.get('dueDate') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid task input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: created, error } = await supabase
    .from('maintenance_tasks')
    .insert({
      agency_id: tenant.agency.id,
      website_id: parsed.data.websiteId,
      title: parsed.data.title.trim(),
      description: parsed.data.description?.trim() || null,
      due_date: parsed.data.dueDate || null,
      status: 'todo',
      created_by: tenant.user.id,
    })
    .select('id')
    .single();

  if (error) {
    return { error: error.message };
  }

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'task.created',
    entity_type: 'maintenance_task',
    entity_id: created.id,
  });

  revalidatePath('/dashboard/tasks');
  return { success: 'Maintenance task created.' };
}

export async function completeTaskAction(formData: FormData) {
  const tenant = await requireTenantContext();
  const taskId = String(formData.get('taskId') || '');
  const workNotes = String(formData.get('workNotes') || '').trim();
  if (!taskId) return;

  const supabase = await createServerSupabaseClient();
  await supabase
    .from('maintenance_tasks')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      work_notes: workNotes || 'Completed scheduled maintenance.',
    })
    .eq('id', taskId)
    .eq('agency_id', tenant.agency.id);

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'task.completed',
    entity_type: 'maintenance_task',
    entity_id: taskId,
  });

  revalidatePath('/dashboard/tasks');
  revalidatePath('/dashboard');
}

export async function deleteTaskAction(taskId: string) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  await supabase
    .from('maintenance_tasks')
    .delete()
    .eq('id', taskId)
    .eq('agency_id', tenant.agency.id);

  revalidatePath('/dashboard/tasks');
}
