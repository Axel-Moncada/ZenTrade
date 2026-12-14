'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ImportCSV } from '@/components/trades/import-csv'
import { AccountSelector } from '@/components/shared/account-selector'
import { UpgradePrompt } from '@/components/shared/upgrade-prompt'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { usePlan } from '@/lib/hooks/usePlan'
import { importLimitReachedMessage } from '@/lib/plans/import-limits'

type AccountSummary = { id: string; name: string; broker: string; initial_balance: number }
type ImportQuotaState = { limit: number | null; remaining: number | null }

export default function ImportPage() {
  const plan = usePlan()
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [selectedAccount, setSelectedAccount] = useState<string>('')
  const [quota, setQuota] = useState<ImportQuotaState | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const fetchAccounts = useCallback(async () => {
    const { data, error } = await supabase
      .from('accounts')
      .select('id, name, broker, initial_balance')
      .order('name')

    if (data && !error) {
      setAccounts(data)
      if (data.length > 0) {
        setSelectedAccount(data[0].id)
      }
    }
  }, [supabase])

  useEffect(() => {
    fetchAccounts()
  }, [fetchAccounts])

  // T3.3a: cupo mensual de import (Free/Starter); el servidor es quien lo hace cumplir
  useEffect(() => {
    if (plan.loading) return
    fetch('/api/trades/import/quota')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ImportQuotaState | null) => setQuota(data ?? { limit: null, remaining: null }))
      .catch(() => setQuota({ limit: null, remaining: null }))
  }, [plan.loading, plan.planKey])

  const handleImportSuccess = () => {
    setTimeout(() => {
      router.push('/dashboard/trades')
    }, 2000)
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-zen-anti-flash">{"Import Trades"}</h1>
          <p className="text-zen-text-muted">{"Upload a CSV with your trades from your trading platform"}</p>
        </div>
        <Link href="/dashboard/trades">
          <Button variant="outline" className="gap-2 border-zen-border-soft text-zen-anti-flash hover:bg-zen-surface">
            <ArrowLeft className="h-4 w-4" />
            {"Back"}
          </Button>
        </Link>
      </div>

      {/* T3.3a: Free y Starter importan hasta el tope mensual; al agotarlo, upgrade */}
      {!plan.loading && quota && quota.limit !== null && quota.remaining === 0 ? (
        <div className="max-w-md mx-auto pt-8">
          <UpgradePrompt
            requiredPlan="pro"
            variant="card"
            message={{ en: "Monthly CSV import limit reached" }}
          />
          <p className="text-center text-sm text-zen-text-muted mt-4">
            {importLimitReachedMessage(quota.limit, plan.planKey)}<br />
            {"Your limit resets on the 1st of next month."}
          </p>
        </div>
      ) : !plan.loading && quota ? (
        <>
          {quota.limit !== null && quota.remaining !== null && (
            <Card className="p-4 border-zen-forest/40 bg-zen-surface/60 text-sm text-zen-anti-flash/80">
              {`You can import ${quota.remaining} of ${quota.limit} trades this month on your plan. Manual logging is unlimited. `}
              <Link href="/dashboard/billing" className="text-zen-caribbean-green hover:underline">
                {"Professional imports without limits."}
              </Link>
            </Card>
          )}

          {/* Account Selector */}
          <Card className="p-4 border-zen-forest/40 bg-zen-surface/60">
            <AccountSelector
              accounts={accounts}
              selectedAccount={selectedAccount}
              onAccountChange={setSelectedAccount}
            />
          </Card>

          {/* Import Component */}
          {selectedAccount && (
            <ImportCSV
              accountId={selectedAccount}
              initialBalance={accounts.find(a => a.id === selectedAccount)?.initial_balance ?? 50000}
              onImportSuccess={handleImportSuccess}
              quotaRemaining={quota.remaining}
              onQuotaChange={(remaining) => setQuota((q) => (q ? { ...q, remaining } : q))}
            />
          )}
        </>
      ) : (
        /* Loading plan state */
        <div className="flex items-center justify-center py-24">
          <div className="text-zen-anti-flash/40 text-sm">{"Loading..."}</div>
        </div>
      )}
    </div>
  )
}
