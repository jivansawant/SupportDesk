import TicketDetailPage from './TicketDetailPage';

export default function AdminTicketDetail() {
  return (
    <TicketDetailPage
      backTo="/admin/tickets"
      backLabel="Back to All Tickets"
      canAssign
      canTransition
      canAddNote
    />
  );
}
