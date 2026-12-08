export type ClientRecord = {
  id: string;
  name: string;
  company: string;
  status: 'Active' | 'Needs follow-up' | 'Proposal sent';
  contact: string;
  lastPublication: string;
  lastActivity: string;
  openRate: string;
};

export const CLIENTS: ClientRecord[] = [
  {
    id: 'c1',
    name: 'Emma Carter',
    company: 'Northstar Retail',
    status: 'Active',
    contact: 'emma.carter@northstar.example',
    lastPublication: 'Spring campaign brochure',
    lastActivity: '2 days ago',
    openRate: '64%',
  },
  {
    id: 'c2',
    name: 'Liam Bennett',
    company: 'Apex Health',
    status: 'Proposal sent',
    contact: 'liam.bennett@apex.example',
    lastPublication: 'Client proposal deck',
    lastActivity: 'Yesterday',
    openRate: '52%',
  },
  {
    id: 'c3',
    name: 'Sophie Turner',
    company: 'Bluewave Systems',
    status: 'Needs follow-up',
    contact: 'sophie.turner@bluewave.example',
    lastPublication: 'Product launch catalog',
    lastActivity: '5 days ago',
    openRate: '33%',
  },
  {
    id: 'c4',
    name: 'Noah Davis',
    company: 'Everfield Studio',
    status: 'Active',
    contact: 'noah.davis@everfield.example',
    lastPublication: 'Quarterly lookbook',
    lastActivity: 'Today',
    openRate: '71%',
  },
];

// ponytail: in-memory store so a send shows up on Home and Clients until reload; a real app would persist it.
let records: ClientRecord[] = CLIENTS;

export function getClients() {
  return records;
}

export function recordSend(clientId: string, publicationTitle: string) {
  records = records.map((item) =>
    item.id === clientId
      ? {
          ...item,
          lastPublication: publicationTitle,
          lastActivity: 'Just now',
          status: item.status === 'Needs follow-up' ? 'Active' : item.status,
        }
      : item,
  );
  return records;
}
