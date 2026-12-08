import { CheckCircle2, Clock, Trash2 } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { completeTaskAction, deleteTaskAction } from '@/features/tasks/actions';
import { NewTaskForm } from '@/features/tasks/new-task-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Website } from '@/types/database';

interface TaskRow {
  id: string;
  website_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: 'todo' | 'in_progress' | 'completed';
  completed_at: string | null;
  work_notes: string | null;
  created_at: string;
}

export default async function TasksPage() {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const [{ data: tasks }, { data: websites }] = await Promise.all([
    supabase
      .from('maintenance_tasks')
      .select('*')
      .eq('agency_id', tenant.agency.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('websites')
      .select('id, name')
      .eq('agency_id', tenant.agency.id)
      .order('name', { ascending: true }),
  ]);

  const taskList = (tasks ?? []) as TaskRow[];
  const siteList = (websites ?? []) as Pick<Website, 'id' | 'name'>[];
  const siteMap = new Map(siteList.map((s) => [s.id, s.name]));
  const today = new Date().toISOString().slice(0, 10);

  const openTasks = taskList.filter((t) => t.status !== 'completed');
  const completedTasks = taskList.filter((t) => t.status === 'completed');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Maintenance Tasks</h1>
        <p className="text-sm text-slate-500">
          Track updates, backups, and fixes—every completed task is included in monthly client PDF reports.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <NewTaskForm websites={siteList} />
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                Open & Overdue Tasks ({openTasks.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {openTasks.length === 0 ? (
                <p className="text-sm text-slate-500">No open maintenance tasks.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {openTasks.map((task) => {
                    const isOverdue = Boolean(task.due_date && task.due_date < today);
                    const delAction = deleteTaskAction.bind(null, task.id);
                    return (
                      <div key={task.id} className="py-3 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-slate-900">{task.title}</p>
                              {isOverdue && <Badge variant="danger">Overdue</Badge>}
                            </div>
                            <p className="text-xs text-slate-500">
                              {siteMap.get(task.website_id) ?? 'Website'}
                              {task.due_date ? ` · Due ${task.due_date}` : ''}
                            </p>
                            {task.description && (
                              <p className="mt-1 text-xs text-slate-600">{task.description}</p>
                            )}
                          </div>
                          <form action={delAction}>
                            <Button type="submit" variant="ghost" size="sm" aria-label="Delete task">
                              <Trash2 className="h-4 w-4 text-rose-600" />
                            </Button>
                          </form>
                        </div>

                        <form action={completeTaskAction} className="flex flex-wrap gap-2">
                          <input type="hidden" name="taskId" value={task.id} />
                          <Input
                            name="workNotes"
                            placeholder="Work performed note (e.g. Updated plugins & cleared cache)"
                            className="h-8 flex-1 min-w-[200px] text-xs"
                          />
                          <Button type="submit" size="sm" variant="outline">
                            Mark completed
                          </Button>
                        </form>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Completed History ({completedTasks.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {completedTasks.length === 0 ? (
                <p className="text-sm text-slate-500">No completed tasks recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {completedTasks.slice(0, 15).map((task) => (
                    <div key={task.id} className="py-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-900">{task.title}</p>
                        <Badge variant="success">Completed</Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        {siteMap.get(task.website_id) ?? 'Website'}
                        {task.completed_at ? ` · ${task.completed_at.slice(0, 10)}` : ''}
                      </p>
                      {task.work_notes && (
                        <p className="mt-1 text-xs text-slate-600">Work log: {task.work_notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
