"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CreditCard, ExternalLink } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"

import { EmptyState, ErrorState, FullPageSpinner, LoadingRows, PageHeader, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { billingState, onboardingStep, useCompany, useShops } from "@/hooks/use-company"
import { createBillingCheckoutSession, getBillingHistory } from "@/lib/api/endpoints/company"
import { friendlyError } from "@/lib/api/errors"
import { formatDate, formatMinorUnits } from "@/lib/format"
import { qk } from "@/lib/query-keys"

const STATUS_COPY: Record<string, string> = {
  trialing: "Free trial",
  active: "Active",
  past_due: "Payment failed",
  unpaid: "Unpaid",
  canceled: "Cancelled",
}

/** After Stripe's card page, the card is confirmed by a webhook — poll until it lands. */
function useCardConfirmation(active: boolean) {
  const queryClient = useQueryClient()
  const { data: company } = useCompany()
  const [waitedLong, setWaitedLong] = useState(false)
  const confirmed = !!company?.hasPaymentMethod

  useEffect(() => {
    if (!active || confirmed) return
    const poll = setInterval(() => queryClient.invalidateQueries({ queryKey: qk.company }), 3000)
    const slow = setTimeout(() => setWaitedLong(true), 30000)
    return () => {
      clearInterval(poll)
      clearTimeout(slow)
    }
  }, [active, confirmed, queryClient])

  return { confirmed, waitedLong }
}

function BillingContent() {
  const params = useSearchParams()
  const checkout = params.get("checkout")
  const company = useCompany()
  const { data: shops } = useShops(company.data != null)
  const history = useQuery({ queryKey: qk.billingHistory, queryFn: () => getBillingHistory(20) })
  const { confirmed, waitedLong } = useCardConfirmation(checkout === "success")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function addCard() {
    setError(null)
    setPending(true)
    try {
      const { url } = await createBillingCheckoutSession()
      window.location.assign(url)
    } catch (err) {
      setError(friendlyError(err))
      setPending(false)
    }
  }

  if (company.isPending) return <FullPageSpinner />
  if (company.isError || !company.data) return <ErrorState error={company.error} onRetry={() => company.refetch()} />
  const c = company.data
  const { locked } = billingState(c)
  const setupUnfinished = onboardingStep(c, shops?.length ?? 0) !== null

  return (
    <>
      <PageHeader title="Billing" description="Your subscription, payment card and invoices." />

      {checkout === "success" &&
        (confirmed ? (
          <Alert>
            <AlertTitle>Card saved</AlertTitle>
            <AlertDescription>
              {setupUnfinished ? (
                <>
                  You&apos;re ready to create your first shop.{" "}
                  <Link className="font-medium underline underline-offset-4" href="/onboarding">
                    Continue setup
                  </Link>
                </>
              ) : (
                "Your card is on file."
              )}
            </AlertDescription>
          </Alert>
        ) : (
          <Alert>
            <AlertTitle className="flex items-center gap-2">
              <Spinner /> Confirming your card with Stripe…
            </AlertTitle>
            <AlertDescription>
              {waitedLong
                ? "This is taking longer than usual. Stripe confirms new cards in the background — refresh this page in a minute."
                : "This usually takes a few seconds."}
            </AlertDescription>
          </Alert>
        ))}
      {checkout === "cancelled" && (
        <Alert>
          <AlertDescription>No card was added.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Subscription
            {c.subscriptionStatus && (
              <Badge variant={locked ? "destructive" : "secondary"}>
                {STATUS_COPY[c.subscriptionStatus] ?? c.subscriptionStatus}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {c.subscriptionStatus === "trialing" && c.trialEndsAt
              ? `Free trial until ${formatDate(c.trialEndsAt)}. Each active shop is billed after that.`
              : c.subscriptionStatus
                ? "Each active shop and add-on is billed monthly."
                : "Your subscription starts when you create your first shop."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <CreditCard className="size-5 text-muted-foreground" />
            <span>{c.hasPaymentMethod ? "A card is on file." : "No card on file yet."}</span>
          </div>
          <FormError message={error} />
          <div>
            <Button onClick={addCard} disabled={pending} variant={c.hasPaymentMethod ? "outline" : "default"}>
              {pending && <Spinner />}
              {c.hasPaymentMethod ? "Replace card" : "Add a card"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {history.isPending && <LoadingRows />}
          {history.isError && <ErrorState error={history.error} onRetry={() => history.refetch()} />}
          {history.data && history.data.invoices.length === 0 && (
            <EmptyState title="No invoices yet" description="Invoices appear here once billing starts." />
          )}
          {history.data && history.data.invoices.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.data.invoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell>{formatDate(invoice.created)}</TableCell>
                      <TableCell>{invoice.number ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={invoice.status === "paid" ? "secondary" : "outline"}>{invoice.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMinorUnits(invoice.amountDue, invoice.currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        {invoice.hostedInvoiceUrl && (
                          <Button
                            variant="ghost"
                            size="sm"
                            render={<a href={invoice.hostedInvoiceUrl} target="_blank" rel="noreferrer" />}
                            nativeButton={false}
                          >
                            View <ExternalLink />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}

export default function BillingPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <BillingContent />
    </Suspense>
  )
}
