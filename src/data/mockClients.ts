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
