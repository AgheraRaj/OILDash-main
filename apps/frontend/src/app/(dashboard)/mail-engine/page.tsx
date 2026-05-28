"use client";

import { useState, useEffect } from "react";
import { toast }               from "sonner";
import {
  IconMailBolt,
  IconAt,
  IconSubject,
  IconClock,
  IconDeviceFloppy,
  IconAlertTriangle,
  IconLoader2,
  IconCheck,
  IconInfoCircle,
} from "@tabler/icons-react";

import {
  getEmailConfig,
  updateEmailConfig,
  getShiftConfig,
  updateShiftConfig,
  type ShiftConfig,
} from "@/services/api/mail-engine.api";

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MailEnginePage() {

  // ── Email config state ────────────────────────────────────────────────────
  const [sendTo,          setSendTo]          = useState("");
  const [subject,         setSubject]         = useState("");
  const [emailLoading,    setEmailLoading]    = useState(true);
  const [emailSaving,     setEmailSaving]     = useState(false);

  // ── Shift config state ────────────────────────────────────────────────────
  const [shifts,          setShifts]          = useState<Omit<ShiftConfig, "id" | "updatedAt">>({
    shift1Start: "06:00", shift1End: "14:00",
    shift2Start: "14:00", shift2End: "22:00",
    shift3Start: "22:00", shift3End: "06:00",
  });
  const [shiftLoading,    setShiftLoading]    = useState(true);
  const [shiftSaving,     setShiftSaving]     = useState(false);

  // ── Load on mount ─────────────────────────────────────────────────────────
  useEffect(() => {
    getEmailConfig()
      .then((c) => { setSendTo(c.sendTo); setSubject(c.subject); })
      .catch(() => toast.error("Failed to load email config"))
      .finally(() => setEmailLoading(false));

    getShiftConfig()
      .then((c) => setShifts({
        shift1Start: c.shift1Start, shift1End: c.shift1End,
        shift2Start: c.shift2Start, shift2End: c.shift2End,
        shift3Start: c.shift3Start, shift3End: c.shift3End,
      }))
      .catch(() => toast.error("Failed to load shift config"))
      .finally(() => setShiftLoading(false));
  }, []);

  // ── Save email config ─────────────────────────────────────────────────────
  async function handleSaveEmail() {
    if (!sendTo || !subject) {
      toast.error("Send To and Subject are required");
      return;
    }
    setEmailSaving(true);
    try {
      await updateEmailConfig({ sendTo, subject });
      toast.success("Email configuration saved");
    } catch {
      toast.error("Failed to save email config");
    } finally {
      setEmailSaving(false);
    }
  }

  // ── Save shift config ─────────────────────────────────────────────────────
  async function handleSaveShifts() {
    setShiftSaving(true);
    try {
      await updateShiftConfig(shifts);
      toast.success("Shift timings saved");
    } catch {
      toast.error("Failed to save shift config");
    } finally {
      setShiftSaving(false);
    }
  }

  function updateShift(key: keyof typeof shifts, value: string) {
    setShifts((prev) => ({ ...prev, [key]: value }));
  }

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-full bg-background p-8 font-mono">
      <div className="mx-auto max-w-[900px] space-y-8">

        {/* ── PAGE HEADER ────────────────────────────────────────────────── */}
        <div className="border-b border-border/60 pb-5">
          <div className="text-[10px] font-black tracking-[0.28em] text-primary">
            NOTIFICATION_ENGINE
          </div>
          <h1 className="mt-2 text-3xl font-black tracking-tight">MAIL ENGINE</h1>
          <p className="mt-3 text-xs uppercase tracking-[0.14em] text-muted">
            Configure fault alert recipients, email subjects, and shift report schedules.
          </p>
        </div>

        {/* ── INFO BANNER ────────────────────────────────────────────────── */}
        <div className="flex items-start gap-3 border border-warning-border bg-warning-soft p-4">
          <IconInfoCircle size={14} className="mt-0.5 flex-shrink-0 text-warning" />
          <div className="text-[10px] font-bold tracking-[0.1em] text-warning">
            Using Resend shared sender domain (onboarding@resend.dev).
            Emails will be delivered to the address below.
            To use a custom sender, add a verified domain in your Resend dashboard and update RESEND_FROM in .env.
          </div>
        </div>

        {/* ── EMAIL CONFIG CARD ──────────────────────────────────────────── */}
        <div className="border border-border bg-surface-1">
          <div className="flex items-center gap-3 border-b border-border px-6 py-4">
            <IconMailBolt size={16} className="text-primary" />
            <div>
              <div className="text-[11px] font-black tracking-[0.14em]">EMAIL CONFIGURATION</div>
              <div className="mt-0.5 text-[9px] font-bold tracking-[0.1em] text-muted">
                Fault alerts and shift reports will be sent to this address
              </div>
            </div>
          </div>

          <div className="space-y-5 p-6">
            {emailLoading ? (
              <div className="space-y-3">
                <div className="h-12 animate-pulse bg-surface-0" />
                <div className="h-12 animate-pulse bg-surface-0" />
              </div>
            ) : (
              <>
                {/* From — read-only, always Resend shared sender */}
                <FieldRow
                  icon={<IconAt size={13} />}
                  label="FROM"
                  hint="Managed by Resend — set RESEND_FROM in .env to change"
                >
                  <div className="flex h-11 w-full items-center border border-border bg-surface-0 px-3
                                  text-[11px] font-bold text-muted">
                    onboarding@resend.dev
                  </div>
                </FieldRow>

                {/* Send To */}
                <FieldRow
                  icon={<IconAt size={13} />}
                  label="SEND TO"
                  hint="Recipient email address for all automated emails"
                >
                  <input
                    type="email"
                    value={sendTo}
                    onChange={(e) => setSendTo(e.target.value)}
                    placeholder="you@gmail.com"
                    className="h-11 w-full border border-border bg-surface-0 px-3
                               text-[11px] font-bold text-foreground outline-none
                               transition-colors placeholder:text-muted
                               focus:border-primary"
                  />
                </FieldRow>

                {/* Subject */}
                <FieldRow
                  icon={<IconSubject size={13} />}
                  label="SUBJECT"
                  hint="Used as the base subject line for shift report emails"
                >
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Industrial Telemetry Report"
                    className="h-11 w-full border border-border bg-surface-0 px-3
                               text-[11px] font-bold text-foreground outline-none
                               transition-colors placeholder:text-muted
                               focus:border-primary"
                  />
                </FieldRow>
              </>
            )}
          </div>

          <div className="flex justify-end border-t border-border px-6 py-4">
            <SaveButton
              onClick={handleSaveEmail}
              loading={emailSaving}
              disabled={emailLoading}
            />
          </div>
        </div>

        {/* ── FAULT ALERT INFO ───────────────────────────────────────────── */}
        <div className="border border-border bg-surface-1">
          <div className="flex items-center gap-3 border-b border-border px-6 py-4">
            <IconAlertTriangle size={16} className="text-danger" />
            <div>
              <div className="text-[11px] font-black tracking-[0.14em]">FAULT ALERT TRIGGER</div>
              <div className="mt-0.5 text-[9px] font-bold tracking-[0.1em] text-muted">
                Read-only — behaviour is fixed by the system
              </div>
            </div>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 gap-4">
              <TriggerRow label="FAULT HIGH detected" active />
              <TriggerRow label="FAULT LOW detected"  active />
              <TriggerRow label="ALARM HIGH detected" active={false} note="no email" />
              <TriggerRow label="ALARM LOW detected"  active={false} note="no email" />
            </div>
            <p className="mt-4 text-[9px] font-bold tracking-[0.1em] text-muted">
              Email contains: device name, fault message, and timestamp (IST).
            </p>
          </div>
        </div>

        {/* ── SHIFT CONFIG CARD ──────────────────────────────────────────── */}
        <div className="border border-border bg-surface-1">
          <div className="flex items-center gap-3 border-b border-border px-6 py-4">
            <IconClock size={16} className="text-primary" />
            <div>
              <div className="text-[11px] font-black tracking-[0.14em]">SHIFT REPORT SCHEDULE</div>
              <div className="mt-0.5 text-[9px] font-bold tracking-[0.1em] text-muted">
                Excel report is generated and emailed at the end of each shift (IST)
              </div>
            </div>
          </div>

          <div className="space-y-4 p-6">
            {shiftLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 animate-pulse bg-surface-0" />
                ))}
              </div>
            ) : (
              [
                { n: 1, startKey: "shift1Start" as const, endKey: "shift1End" as const },
                { n: 2, startKey: "shift2Start" as const, endKey: "shift2End" as const },
                { n: 3, startKey: "shift3Start" as const, endKey: "shift3End" as const },
              ].map(({ n, startKey, endKey }) => (
                <ShiftRow
                  key={n}
                  number={n}
                  start={shifts[startKey]}
                  end={shifts[endKey]}
                  onChangeStart={(v) => updateShift(startKey, v)}
                  onChangeEnd={(v)   => updateShift(endKey, v)}
                />
              ))
            )}
          </div>

          <div className="flex justify-end border-t border-border px-6 py-4">
            <SaveButton
              onClick={handleSaveShifts}
              loading={shiftSaving}
              disabled={shiftLoading}
            />
          </div>
        </div>

      </div>
    </div>
  );
}

// ─── Shift Row ────────────────────────────────────────────────────────────────

function ShiftRow({
  number, start, end, onChangeStart, onChangeEnd,
}: {
  number:        number;
  start:         string;
  end:           string;
  onChangeStart: (v: string) => void;
  onChangeEnd:   (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-4 border border-border bg-surface-0 p-4">
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center
                      border border-primary-border bg-primary-soft text-[10px]
                      font-black text-primary">
        S{number}
      </div>
      <div className="flex-1">
        <div className="mb-2 text-[9px] font-black tracking-[0.14em] text-muted">
          SHIFT {number}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[8px] font-bold tracking-[0.1em] text-muted">START</span>
            <input
              type="time"
              value={start}
              onChange={(e) => onChangeStart(e.target.value)}
              className="h-9 w-28 border border-border bg-surface-1 px-2
                         text-[11px] font-bold text-foreground outline-none
                         transition-colors focus:border-primary"
            />
          </div>
          <span className="mt-4 text-[10px] font-black text-muted">→</span>
          <div className="flex flex-col gap-1">
            <span className="text-[8px] font-bold tracking-[0.1em] text-muted">END</span>
            <input
              type="time"
              value={end}
              onChange={(e) => onChangeEnd(e.target.value)}
              className="h-9 w-28 border border-border bg-surface-1 px-2
                         text-[11px] font-bold text-foreground outline-none
                         transition-colors focus:border-primary"
            />
          </div>
          <div className="mt-4 flex-1 text-right text-[9px] font-bold tracking-[0.1em] text-muted">
            Email fires at {end} IST
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Field Row ────────────────────────────────────────────────────────────────

function FieldRow({
  icon, label, hint, children,
}: {
  icon:     React.ReactNode;
  label:    string;
  hint:     string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="text-primary">{icon}</span>
        <span className="text-[9px] font-black tracking-[0.16em]">{label}</span>
        <span className="text-[8px] font-bold text-muted">— {hint}</span>
      </div>
      {children}
    </div>
  );
}

// ─── Trigger Row ──────────────────────────────────────────────────────────────

function TriggerRow({
  label, active, note,
}: {
  label:   string;
  active:  boolean;
  note?:   string;
}) {
  return (
    <div className={`flex items-center justify-between border p-3 ${
      active
        ? "border-danger-border bg-danger-soft"
        : "border-border bg-surface-0"
    }`}>
      <div className="flex items-center gap-2">
        <div className={`h-1.5 w-1.5 rounded-full ${active ? "bg-danger" : "bg-muted"}`} />
        <span className={`text-[10px] font-black tracking-[0.06em] ${active ? "text-danger" : "text-muted"}`}>
          {label}
        </span>
      </div>
      {active ? (
        <div className="flex items-center gap-1 text-[9px] font-black text-danger">
          <IconCheck size={10} /> ACTIVE
        </div>
      ) : (
        <span className="text-[9px] font-bold text-muted">{note}</span>
      )}
    </div>
  );
}

// ─── Save Button ──────────────────────────────────────────────────────────────

function SaveButton({
  onClick, loading, disabled,
}: {
  onClick:  () => void;
  loading:  boolean;
  disabled: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading || disabled}
      className="flex h-10 items-center gap-2 border border-primary-border bg-primary-soft
                 px-5 text-[10px] font-black tracking-[0.14em] text-primary
                 transition-colors hover:bg-primary hover:text-white
                 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {loading
        ? <><IconLoader2 size={13} className="animate-spin" /> SAVING...</>
        : <><IconDeviceFloppy size={13} /> SAVE CHANGES</>
      }
    </button>
  );
}