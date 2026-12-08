'use client';

import { useActionState } from 'react';
import { createClientAction, type ClientActionState } from '@/features/clients/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';

const initialState: ClientActionState = {};

export function NewClientForm() {
  const [state, formAction, isPending] = useActionState(createClientAction, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add Client</CardTitle>
        <CardDescription>Store client details securely in your workspace.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-3">
          {state.error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {state.error}
            </div>
          )}
          {state.success && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {state.success}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="name">Client / Business Name</Label>
            <Input id="name" name="name" required placeholder="GreenLeaf Bakery" />
          </div>

          <div className="space-y-1">
            <Label htmlFor="contactName">Contact Person</Label>
            <Input id="contactName" name="contactName" placeholder="Priya Nair" />
          </div>

          <div className="space-y-1">
            <Label htmlFor="contactEmail">Contact Email</Label>
            <Input id="contactEmail" name="contactEmail" type="email" placeholder="priya@greenleaf.in" />
          </div>

          <div className="space-y-1">
            <Label htmlFor="contactPhone">Phone / WhatsApp</Label>
            <Input id="contactPhone" name="contactPhone" placeholder="+91 98765 43210" />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Saving...' : 'Add client'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
