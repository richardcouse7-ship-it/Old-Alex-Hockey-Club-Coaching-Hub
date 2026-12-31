import React, { useState, useEffect } from 'react';
import {
  PhoneCall,
  ShieldAlert,
  HeartPulse,
  AlertTriangle,
  X,
  MessageSquare,
  Copy,
  Check,
  Edit3,
  CheckCircle2,
  Save,
} from 'lucide-react';
import { EapConfig, Player } from '../../types';
import { useAppStore } from '../../store';

interface EmergencySafetyModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPlayer?: Player | null;
  pitchSectorCode?: string;
}

export const EmergencySafetyModal: React.FC<EmergencySafetyModalProps> = ({
  isOpen,
  onClose,
  selectedPlayer,
  pitchSectorCode = 'Pitch 1 North',
}) => {
  const eapConfig = useAppStore((s) => s.eapConfig);
  const updateEapConfig = useAppStore((s) => s.updateEapConfig);
  const showToast = useAppStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<'contacts' | 'defib' | 'parent-alert'>('contacts');
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);
  const [isEditingEap, setIsEditingEap] = useState(false);
  const [draftConfig, setDraftConfig] = useState<EapConfig>(eapConfig);

  // Parent WhatsApp injury draft state (no prefilled demo injury description)
  const [parentName, setParentName] = useState(selectedPlayer?.parentName || '');
  const [parentPhone, setParentPhone] = useState(selectedPlayer?.parentPhone || '');
  const [playerName, setPlayerName] = useState(selectedPlayer?.name || '');
  const [sectorLocation, setSectorLocation] = useState(pitchSectorCode);
  const [injurySummary, setInjurySummary] = useState('');
  const [alertCopied, setAlertCopied] = useState(false);

  useEffect(() => {
    setDraftConfig(eapConfig);
  }, [eapConfig, isOpen]);

  useEffect(() => {
    if (selectedPlayer) {
      setParentName(selectedPlayer.parentName || '');
      setParentPhone(selectedPlayer.parentPhone || '');
      setPlayerName(selectedPlayer.name || '');
    }
  }, [selectedPlayer]);

  if (!isOpen) return null;

  const unverifiedContactsCount = eapConfig.contacts.filter((c) => !c.isVerified).length;
  const unverifiedTotal = unverifiedContactsCount + (eapConfig.aedVerified ? 0 : 1);

  const handleCopyPhone = (label: string, number: string) => {
    if (!number.trim()) return;
    navigator.clipboard.writeText(number);
    setCopiedNumber(label);
    setTimeout(() => setCopiedNumber(null), 2500);
  };

  const handleUpdateDraftContact = (
    id: string,
    updates: Partial<EapConfig['contacts'][number]>
  ) => {
    setDraftConfig((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
  };

  const handleSaveEap = () => {
    const nowIso = new Date().toISOString().split('T')[0];
    const finalized: EapConfig = {
      ...draftConfig,
      contacts: draftConfig.contacts.map((c) => {
        const hasPhone = c.phone.trim().length > 0;
        const verified = hasPhone && c.isVerified;
        return {
          ...c,
          phone: c.phone.trim(),
          isVerified: verified,
          verifiedAt: verified ? c.verifiedAt || nowIso : undefined,
        };
      }),
      aedVerifiedAt: draftConfig.aedVerified ? draftConfig.aedVerifiedAt || nowIso : undefined,
    };
    updateEapConfig(finalized);
    setIsEditingEap(false);
    showToast('Emergency EAP directory & AED details saved.');
  };

  const generateParentWhatsAppMessage = () => {
    const details = injurySummary.trim() || '[Enter injury / treatment details]';
    return `🚨 *OLD ALEX HOCKEY CLUB — PITCHSIDE WELFARE UPDATE* 🚨
Hi ${parentName || 'Parent'},

This is the Old Alex pitchside coaching team at Milltown.
${playerName || 'Your child'} has sustained a knock/injury during session on *${sectorLocation}*.

🏥 *Details:* ${details}
A coach/first-aider is with them at the sector dugout.

Please come over to the pitch dugout when convenient, or call us directly.
— Old Alex Coaching & Welfare Team`;
  };

  const handleSendWhatsAppToParent = () => {
    const text = encodeURIComponent(generateParentWhatsAppMessage());
    const cleanPhone = parentPhone.replace(/[^0-9]/g, '');
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  };

  const toTelHref = (phone: string) => {
    const cleaned = phone.replace(/[^\d+]/g, '');
    return cleaned ? `tel:${cleaned}` : '#';
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 cursor-pointer"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Emergency Fast-Dial & Medical Protocol"
    >
      <div
        className="bg-neutral-950 border-2 border-red-600/70 rounded-3xl w-full max-w-3xl shadow-2xl shadow-red-950/40 overflow-hidden flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Emergency Red Banner */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-red-700 via-red-600 to-red-800 text-white flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-black/40 border border-white/20 flex items-center justify-center font-bold">
              <ShieldAlert className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-mono-data uppercase tracking-wider font-extrabold bg-black/30 px-2 py-0.5 rounded">
                Old Alex HC · Milltown Pitchside Safety
              </span>
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                Emergency Fast-Dial &amp; Medical Protocol
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white transition-colors border border-white/20"
            aria-label="Close emergency safety modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unverified Warning Banner */}
        {unverifiedTotal > 0 && (
          <div className="px-4 sm:px-6 py-3 bg-amber-950/80 border-b border-amber-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-100">
            <div className="flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Action Required Before Pitchside Use:</strong> {unverifiedTotal} club EAP{' '}
                {unverifiedTotal === 1 ? 'item is' : 'items are'} unverified. Confirm real club numbers and AED access on-site.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsEditingEap((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] shrink-0 flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditingEap ? 'Cancel Edit' : 'Verify & Edit EAP'}</span>
            </button>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 bg-black border-b border-neutral-800 text-center text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={`py-3 flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
              activeTab === 'contacts'
                ? 'border-red-500 text-white bg-neutral-900/60'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <PhoneCall className="w-4 h-4 text-red-500" />
            <span>Fast-Dial Directory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('defib')}
            className={`py-3 flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
              activeTab === 'defib'
                ? 'border-red-500 text-white bg-neutral-900/60'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <HeartPulse className="w-4 h-4 text-emerald-400" />
            <span>Defib (AED) Protocol</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('parent-alert')}
            className={`py-3 flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
              activeTab === 'parent-alert'
                ? 'border-red-500 text-white bg-neutral-900/60'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-amber-400" />
            <span>Parent Injury Alert</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="p-4 sm:p-6 max-h-[70vh] overflow-y-auto space-y-4">
          {/* TAB 1: FAST-DIAL DIRECTORY */}
          {activeTab === 'contacts' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-neutral-300">
                  1-tap phone dialer for verified emergency contacts. Placeholder numbers have been removed for safety.
                </p>
                {unverifiedTotal === 0 && (
                  <button
                    type="button"
                    onClick={() => setIsEditingEap((prev) => !prev)}
                    className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isEditingEap ? 'Cancel' : 'Edit Contacts'}</span>
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {(isEditingEap ? draftConfig.contacts : eapConfig.contacts).map((contact) => {
                  const hasValidPhone = contact.phone.trim().length > 0;
                  const canDial = hasValidPhone && contact.isVerified;

                  return (
                    <div
                      key={contact.id}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                        contact.isVerified && hasValidPhone
                          ? 'bg-neutral-900/70 border-neutral-800'
                          : 'bg-amber-950/20 border-amber-800/60'
                      }`}
                    >
                      {isEditingEap && !contact.isPublicEmergency ? (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">{contact.label}</span>
                            <label className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-semibold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={contact.isVerified}
                                disabled={!contact.phone.trim()}
                                onChange={(e) =>
                                  handleUpdateDraftContact(contact.id, { isVerified: e.target.checked })
                                }
                                className="accent-emerald-500"
                              />
                              <span>Confirm verified real number</span>
                            </label>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="tel"
                              value={contact.phone}
                              onChange={(e) =>
                                handleUpdateDraftContact(contact.id, {
                                  phone: e.target.value,
                                  isVerified: e.target.value.trim() ? contact.isVerified : false,
                                })
                              }
                              placeholder="Enter verified phone number"
                              className="bg-black border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white font-mono-data focus:outline-none focus:border-red-500"
                            />
                            <input
                              type="text"
                              value={contact.description}
                              onChange={(e) =>
                                handleUpdateDraftContact(contact.id, { description: e.target.value })
                              }
                              placeholder="Name / responsibility"
                              className="bg-black border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded font-mono-data font-bold border ${
                                  contact.isPublicEmergency
                                    ? 'bg-red-950 text-red-400 border-red-800'
                                    : contact.isVerified && hasValidPhone
                                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                    : 'bg-amber-950 text-amber-300 border-amber-700'
                                }`}
                              >
                                {contact.isVerified && hasValidPhone
                                  ? `✓ ${contact.roleBadge}`
                                  : `UNVERIFIED · ${contact.roleBadge}`}
                              </span>
                              <h4 className="text-sm font-bold text-white leading-snug">
                                {contact.label}
                              </h4>
                            </div>
                            <p className="text-xs text-neutral-400">{contact.description}</p>
                            <p className="text-xs font-mono-data font-bold text-red-400">
                              {hasValidPhone ? contact.phone : 'Number not configured yet'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {canDial ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCopyPhone(contact.label, contact.phone)}
                                  className="p-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 transition-colors"
                                  title="Copy number"
                                >
                                  {copiedNumber === contact.label ? (
                                    <Check className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </button>
                                <a
                                  href={toTelHref(contact.phone)}
                                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-600/30 transition-transform active:scale-95"
                                >
                                  <PhoneCall className="w-4 h-4" />
                                  <span>Call Now</span>
                                </a>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setIsEditingEap(true)}
                                className="px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-amber-300 border border-amber-700/70 font-bold text-xs flex items-center gap-1.5"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Configure &amp; Verify</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {isEditingEap && (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftConfig(eapConfig);
                      setIsEditingEap(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-neutral-900 text-neutral-300 border border-neutral-700 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEap}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save EAP Contacts</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DEFIBRILLATOR (AED) PROTOCOL */}
          {activeTab === 'defib' && (
            <div className="space-y-4">
              <div
                className={`p-5 rounded-2xl border space-y-3 ${
                  eapConfig.aedVerified
                    ? 'bg-emerald-950/40 border-emerald-500/40'
                    : 'bg-amber-950/30 border-amber-600/60'
                }`}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center font-bold shadow-lg shrink-0 ${
                        eapConfig.aedVerified ? 'bg-emerald-600' : 'bg-amber-600'
                      }`}
                    >
                      <HeartPulse className="w-7 h-7" />
                    </div>
                    <div>
                      <span
                        className={`text-[10px] font-mono-data font-bold uppercase tracking-wider flex items-center gap-1 ${
                          eapConfig.aedVerified ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {eapConfig.aedVerified ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verified AED Location
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5" /> Unverified — Confirm On-Site
                          </>
                        )}
                      </span>
                      <h3 className="text-base font-extrabold text-white">
                        {eapConfig.aedLocation}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingEap((prev) => !prev)}
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/20 text-white text-[11px] font-semibold"
                  >
                    {isEditingEap ? 'Cancel' : 'Edit & Verify AED'}
                  </button>
                </div>

                {isEditingEap ? (
                  <div className="space-y-2.5 bg-black/40 p-3.5 rounded-xl border border-neutral-800">
                    <input
                      type="text"
                      value={draftConfig.aedLocation}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({ ...prev, aedLocation: e.target.value }))
                      }
                      placeholder="Exact AED location"
                      className="w-full bg-black border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                    <textarea
                      rows={2}
                      value={draftConfig.aedAccessNotes}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({ ...prev, aedAccessNotes: e.target.value }))
                      }
                      placeholder="Cabinet access instructions, lock/code details, pad expiry date"
                      className="w-full bg-black border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                    <label className="flex items-center gap-2 text-xs text-emerald-300 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftConfig.aedVerified}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({ ...prev, aedVerified: e.target.checked }))
                        }
                        className="accent-emerald-500"
                      />
                      <span>I have physically verified this AED location, access, and readiness</span>
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSaveEap}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Save AED Verification
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-neutral-100 space-y-1.5 bg-black/40 p-3.5 rounded-xl border border-neutral-800">
                    <p>
                      📍 <strong>Location:</strong> {eapConfig.aedLocation}
                    </p>
                    <p>
                      🔑 <strong>Access Notes:</strong> {eapConfig.aedAccessNotes}
                    </p>
                    {eapConfig.aedVerifiedAt && (
                      <p className="text-[11px] text-emerald-300 font-mono-data">
                        Last verified: {eapConfig.aedVerifiedAt}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* 4-Step Action Checklist */}
              <div className="space-y-2">
                <h4 className="text-xs font-mono-data uppercase tracking-wider font-bold text-neutral-300">
                  Cardiac Emergency Protocol (First 4 Minutes)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-1">
                    <span className="text-xs font-mono-data font-bold text-red-500">1. Dispatch Runner</span>
                    <p className="text-xs text-neutral-300">
                      Send a coach/parent immediately to retrieve the AED box.
                    </p>
                  </div>

                  <div className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-1">
                    <span className="text-xs font-mono-data font-bold text-red-500">2. Call 999 / 112</span>
                    <p className="text-xs text-neutral-300">
                      State: <em>&quot;Old Alexandra Hockey Club, Milltown, Dublin 6. Suspected cardiac arrest on hockey pitch.&quot;</em>
                    </p>
                  </div>

                  <div className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-1">
                    <span className="text-xs font-mono-data font-bold text-red-500">3. Continuous CPR</span>
                    <p className="text-xs text-neutral-300">
                      30 chest compressions at 100–120 bpm to 2 rescue breaths.
                    </p>
                  </div>

                  <div className="p-3.5 bg-neutral-900 border border-neutral-800 rounded-xl space-y-1">
                    <span className="text-xs font-mono-data font-bold text-red-500">4. Open &amp; Power On AED</span>
                    <p className="text-xs text-neutral-300">
                      The device speaks verbal instructions. Peel and apply pads as diagrammed on chest.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PARENT INJURY ALERT DISPATCH */}
          {activeTab === 'parent-alert' && (
            <div className="space-y-4">
              <p className="text-xs text-neutral-300">
                Draft a WhatsApp message to notify a parent about a pitchside injury or checkup.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Player Name
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Enter player name"
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Parent Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="Enter parent mobile"
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500 font-mono-data"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Parent Name
                  </label>
                  <input
                    type="text"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Enter parent name"
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Pitch Location
                  </label>
                  <input
                    type="text"
                    value={sectorLocation}
                    onChange={(e) => setSectorLocation(e.target.value)}
                    placeholder="e.g. Pitch 1 North"
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Injury / Treatment Summary
                </label>
                <textarea
                  rows={2}
                  value={injurySummary}
                  onChange={(e) => setInjurySummary(e.target.value)}
                  placeholder="Describe injury and treatment applied..."
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-neutral-900/70 border border-neutral-800 space-y-1.5">
                <span className="text-[10px] font-mono-data uppercase tracking-wider text-neutral-400 font-bold">
                  Formatted WhatsApp Message Preview:
                </span>
                <p className="text-xs text-neutral-200 whitespace-pre-wrap bg-black/60 p-3 rounded-xl border border-neutral-850 font-mono leading-relaxed">
                  {generateParentWhatsAppMessage()}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(generateParentWhatsAppMessage());
                    setAlertCopied(true);
                    setTimeout(() => setAlertCopied(false), 2500);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs border border-neutral-750 flex items-center gap-1.5 transition-colors"
                >
                  {alertCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{alertCopied ? 'Copied!' : 'Copy Text'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendWhatsAppToParent}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-transform active:scale-95"
                >
                  <MessageSquare className="w-4 h-4 fill-current" />
                  <span>Send WhatsApp to Parent</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
