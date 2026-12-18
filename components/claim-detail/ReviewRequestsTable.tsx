import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DECISION_LABELS, sortRequestsNewestFirst } from "@/lib/reconsideration";
import { formatReceived } from "@/lib/format";
import type { ReviewRequest } from "@/types/claimReconsideration";

export const NO_REQUESTS_MESSAGE = "No review requests yet";

/** Every reconsideration attempt on the claim, newest first. Accepting a rejection or a write-off is not an attempt. */
export default function ReviewRequestsTable({ requests }: { requests: ReviewRequest[] }) {
  return (
    <section aria-labelledby="requests-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <h2 id="requests-heading" className="text-base font-semibold text-foreground">
        Review requests on this claim
      </h2>
      <div className="mt-3">
        <Table>
          <TableHeader className="bg-transparent text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              <TableHead>Attempt</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Approved by</TableHead>
              <TableHead>Insurer&apos;s answer</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                  {NO_REQUESTS_MESSAGE}
                </TableCell>
              </TableRow>
            )}
            {sortRequestsNewestFirst(requests).map((request) => (
              <TableRow key={request.id} data-attempt={request.attempt}>
                <TableCell className="font-semibold">{request.attempt}</TableCell>
                <TableCell className="whitespace-nowrap">{request.sentAt ? formatReceived(request.sentAt) : "Not sent yet"}</TableCell>
                <TableCell className="max-w-48 break-words">{request.approvedBy ?? "Waiting"}</TableCell>
                <TableCell className="max-w-72 break-words whitespace-normal">
                  {request.insurerDecision ? (
                    <>
                      <span className="font-semibold">{DECISION_LABELS[request.insurerDecision.outcome]}</span>
                      {request.insurerDecision.note && <span className="block text-xs text-muted-foreground">{request.insurerDecision.note}</span>}
                    </>
                  ) : (
                    "—"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
