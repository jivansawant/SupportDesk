import TicketDetailPage from './TicketDetailPage';

export default function SupportTicketDetail() {
  return (
    <TicketDetailPage
      backTo="/support/tickets"
      backLabel="Back to Assigned Queue"
      canAssign={false}
      canTransition
      canAddNote={false}
    />
  );
}
