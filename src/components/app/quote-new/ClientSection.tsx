import { Users } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { MobileSheetSelect, type SheetSelectOption } from '@/components/app/MobileSheetSelect';
import { CollapsibleSection } from '@/components/app/CollapsibleSection';

interface ClientRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

interface ClientSectionProps {
  clients: ClientRow[];
  selectedClientId: string;
  onSelectClient: (clientId: string) => void;
  onNewClient: () => void;
  expanded: boolean;
  onToggle: () => void;
}

export function ClientSection({
  clients,
  selectedClientId,
  onSelectClient,
  onNewClient,
  expanded,
  onToggle,
}: ClientSectionProps) {
  const selectedClient = clients.find((c) => c.id === selectedClientId);

  return (
    <CollapsibleSection
      icon={Users}
      title="Cliente"
      summary={selectedClient ? `— ${selectedClient.name}` : undefined}
      open={expanded}
      onToggle={onToggle}
    >
      <div className="space-y-4">
        <div>
          <Label>Selecionar cliente existente</Label>
          <MobileSheetSelect
            value={selectedClientId}
            title="Selecionar cliente"
            placeholder="Escolher cliente..."
            emptyMessage="Nenhum cliente ainda."
            options={[
              ...clients.map<SheetSelectOption>((c) => ({ value: c.id, label: c.name })),
              { value: '__new', label: '+ Novo Cliente', primary: true, dividerBefore: clients.length > 0 },
            ]}
            onChange={(v) => {
              if (v === '__new') {
                onNewClient();
                return;
              }
              onSelectClient(v);
            }}
          />
        </div>

        {selectedClient && (
          <div className="grid md:grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40 text-sm">
            <div><span className="text-muted-foreground">Email:</span> {selectedClient.email || '—'}</div>
            <div><span className="text-muted-foreground">Telefone:</span> {selectedClient.phone || '—'}</div>
            <div className="md:col-span-2"><span className="text-muted-foreground">Morada:</span> {selectedClient.address || '—'}</div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}
