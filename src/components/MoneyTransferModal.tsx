import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Percent,
  Send,
  ShieldCheck,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import { CareerState } from '../types/game';

export type TransferActionMode = 'deposit' | 'withdraw' | 'send';

interface MoneyTransferModalProps {
  career: CareerState;
  onClose: () => void;
  onExecuteTransfer: (
    mode: TransferActionMode,
    amount: number,
    recipient: string,
    note: string,
    sourceAccount?: 'cash' | 'bank',
  ) => boolean;
  onClaimBankInterest: () => boolean;
  onBuyFleetPass: (passType: 'toll' | 'insurance') => boolean;
}

const PRESET_RECIPIENTS = [
  'Metro Fuel Credit',
  'Fleet Partner Account',
  'Family Savings Account',
  'Central Transit Depot',
];

export const MoneyTransferModal: React.FC<MoneyTransferModalProps> = ({
  career,
  onClose,
  onExecuteTransfer,
  onClaimBankInterest,
  onBuyFleetPass,
}) => {
  const [mode, setMode] = useState<TransferActionMode>('deposit');
  const [sourceAccount, setSourceAccount] = useState<'cash' | 'bank'>('cash');
  const [amountInput, setAmountInput] = useState<string>('250');
  const [recipient, setRecipient] = useState<string>('Fleet Partner Account');
  const [note, setNote] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const availableBalance =
    mode === 'deposit'
      ? career.cash
      : mode === 'withdraw'
        ? career.bankBalance
        : sourceAccount === 'cash'
          ? career.cash
          : career.bankBalance;

  const parsedAmount = Math.floor(Number(amountInput) || 0);
  const isValidAmount = parsedAmount > 0 && parsedAmount <= availableBalance;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (parsedAmount <= 0) {
      setErrorMsg('Enter an amount greater than $0.');
      return;
    }
    if (parsedAmount > availableBalance) {
      setErrorMsg('Insufficient balance in selected account.');
      return;
    }
    const finalRecipient =
      mode === 'deposit'
        ? 'Transit Bank Vault'
        : mode === 'withdraw'
          ? 'Driver Pocket Cash'
          : recipient.trim() || 'External Transfer';

    const ok = onExecuteTransfer(
      mode,
      parsedAmount,
      finalRecipient,
      note.trim(),
      sourceAccount,
    );
    if (ok) {
      setFeedback(
        `$${parsedAmount.toLocaleString()} transferred (${finalRecipient}) and saved.`,
      );
      setNote('');
    } else {
      setErrorMsg('Transfer could not be completed.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Driver Bank &amp; Money Transfer
              </h2>
              <p className="text-xs text-slate-400">
                All balances and transfers are saved automatically.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Account Summary */}
        <div className="grid grid-cols-2 gap-3 border-b border-white/10 bg-slate-900/60 px-5 py-3.5">
          <div className="rounded-lg border border-white/10 bg-slate-950 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              <span>Driver Pocket Cash</span>
            </div>
            <div className="mt-1 font-telemetry text-2xl font-bold text-emerald-400">
              ${career.cash.toLocaleString()}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-slate-950 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Building2 className="h-3.5 w-3.5 text-sky-400" />
              <span>Bank Vault Balance</span>
            </div>
            <div className="mt-1 font-telemetry text-2xl font-bold text-sky-400">
              ${career.bankBalance.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Transfer Mode Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-slate-900/40 p-2">
          <button
            type="button"
            onClick={() => {
              setMode('deposit');
              setErrorMsg(null);
              setFeedback(null);
            }}
            className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'deposit'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Cash → Bank
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('withdraw');
              setErrorMsg(null);
              setFeedback(null);
            }}
            className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'withdraw'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Bank → Cash
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('send');
              setErrorMsg(null);
              setFeedback(null);
            }}
            className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'send'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Send Transfer
          </button>
        </div>

        {/* Transfer Form + History */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'send' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Pay From Account
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSourceAccount('cash')}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                        sourceAccount === 'cash'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/10 bg-slate-900 text-slate-300'
                      }`}
                    >
                      Pocket Cash (${career.cash.toLocaleString()})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceAccount('bank')}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                        sourceAccount === 'bank'
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : 'border-white/10 bg-slate-900 text-slate-300'
                      }`}
                    >
                      Bank Vault (${career.bankBalance.toLocaleString()})
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Recipient / Account ID
                  </label>
                  <input
                    type="text"
                    maxLength={36}
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="Enter driver name or account ID"
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PRESET_RECIPIENTS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRecipient(preset)}
                        className={`rounded border px-2 py-1 text-[11px] cursor-pointer ${
                          recipient === preset
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : 'border-white/10 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Transfer Amount ($)
                </label>
                <span className="font-telemetry text-[11px] text-slate-400">
                  Available: ${availableBalance.toLocaleString()}
                </span>
              </div>
              <input
                type="number"
                min={1}
                max={Math.max(1, availableBalance)}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 font-telemetry text-base font-bold text-white outline-none focus:border-emerald-400"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[100, 250, 500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(Math.min(amt, availableBalance || amt)))}
                    className="rounded border border-white/15 bg-slate-900 px-2.5 py-1 font-telemetry text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    ${amt}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAmountInput(String(availableBalance))}
                  className="rounded border border-white/15 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-slate-800 cursor-pointer"
                >
                  Max
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Transfer Note (Optional)
              </label>
              <input
                type="text"
                maxLength={48}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Shift earnings deposit / Fuel settlement"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
              />
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {feedback && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{feedback}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!isValidAmount}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 transition-colors cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>
                {mode === 'deposit'
                  ? `Deposit $${parsedAmount.toLocaleString()} to Bank`
                  : mode === 'withdraw'
                    ? `Withdraw $${parsedAmount.toLocaleString()} to Cash`
                    : `Send $${parsedAmount.toLocaleString()} Transfer`}
              </span>
            </button>
          </form>

          {/* Bank Yield & Transit Fleet Passes */}
          <div className="border-t border-white/10 pt-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-300">
              Bank Yield &amp; Fleet Passes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  const ok = onClaimBankInterest();
                  if (ok) {
                    setFeedback('Bank +5% interest yield credited to your Bank Vault!');
                    setErrorMsg(null);
                  } else {
                    setErrorMsg('Bank yield available every 2 minutes (min $100 in bank).');
                  }
                }}
                className="flex flex-col items-start rounded-lg border border-sky-400/30 bg-slate-900/80 p-2.5 text-left hover:bg-slate-800 cursor-pointer"
              >
                <div className="flex items-center gap-1 text-xs font-bold text-sky-300">
                  <Percent className="h-3.5 w-3.5" />
                  <span>Bank +5% Yield</span>
                </div>
                <span className="mt-1 font-telemetry text-[11px] text-slate-400">
                  +${Math.max(0, Math.round(career.bankBalance * 0.05)).toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                disabled={career.hasTollPass || career.cash < 450}
                onClick={() => {
                  if (onBuyFleetPass('toll')) {
                    setFeedback('Express Toll Pass activated permanently!');
                    setErrorMsg(null);
                  }
                }}
                className={`flex flex-col items-start rounded-lg border p-2.5 text-left ${
                  career.hasTollPass
                    ? 'border-emerald-400/50 bg-emerald-950/30 text-emerald-300'
                    : 'border-white/15 bg-slate-900/80 hover:bg-slate-800 disabled:opacity-50 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-1 text-xs font-bold text-amber-300">
                  <Ticket className="h-3.5 w-3.5" />
                  <span>Toll Pass</span>
                </div>
                <span className="mt-1 font-telemetry text-[11px] text-slate-400">
                  {career.hasTollPass ? 'Active (Free Tolls)' : 'Buy $450'}
                </span>
              </button>

              <button
                type="button"
                disabled={career.hasInsurance || career.cash < 600}
                onClick={() => {
                  if (onBuyFleetPass('insurance')) {
                    setFeedback('Collision Protection Insurance activated!');
                    setErrorMsg(null);
                  }
                }}
                className={`flex flex-col items-start rounded-lg border p-2.5 text-left ${
                  career.hasInsurance
                    ? 'border-emerald-400/50 bg-emerald-950/30 text-emerald-300'
                    : 'border-white/15 bg-slate-900/80 hover:bg-slate-800 disabled:opacity-50 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Insurance</span>
                </div>
                <span className="mt-1 font-telemetry text-[11px] text-slate-400">
                  {career.hasInsurance ? 'Active (-60% Dmg)' : 'Buy $600'}
                </span>
              </button>
            </div>
          </div>

          {/* Saved Transfer Ledger */}
          <div className="border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300">
                Saved Transfer Ledger
              </h3>
              <span className="font-telemetry text-[11px] text-slate-400">
                {career.transfers.length} records
              </span>
            </div>

            {career.transfers.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No money transfers yet. Completed transfers appear here and stay saved.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {career.transfers.slice(0, 15).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {tx.direction === 'withdraw' || tx.direction === 'receive' ? (
                        <ArrowDownLeft className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-amber-400" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {tx.counterparty}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {tx.note || tx.direction.toUpperCase()} ·{' '}
                          {new Date(tx.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-telemetry font-bold shrink-0 ${
                        tx.direction === 'withdraw' || tx.direction === 'receive'
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {tx.direction === 'withdraw' || tx.direction === 'receive' ? '+' : '-'}$
                      {tx.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
