import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ConnectSidebar } from '../components/connect/ConnectSidebar';
import { FeedbackForm } from '../components/connect/FeedbackForm';
import { GeneralEnquiryForm } from '../components/connect/GeneralEnquiryForm';
import {
  MeetingRequestForm,
  type ConnectReceipt,
} from '../components/connect/MeetingRequestForm';
import type { ProfileSettings } from '../shared/types';

export type ConnectTab = 'meeting' | 'enquiry' | 'feedback';

const RECEIPT_STORAGE_KEY = 'mnr_connect_receipt_state';

interface StoredReceiptState {
  activeTab: ConnectTab;
  meeting: ConnectReceipt | null;
  enquiry: ConnectReceipt | null;
  feedback: ConnectReceipt | null;
}

function readStoredReceipts(): StoredReceiptState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReceiptState>;
    const tab: ConnectTab =
      parsed.activeTab === 'enquiry' || parsed.activeTab === 'feedback'
        ? parsed.activeTab
        : 'meeting';
    return {
      activeTab: tab,
      meeting: parsed.meeting?.referenceCode ? parsed.meeting : null,
      enquiry: parsed.enquiry?.referenceCode ? parsed.enquiry : null,
      feedback: parsed.feedback?.referenceCode ? parsed.feedback : null,
    };
  } catch {
    return null;
  }
}

function writeStoredReceipts(state: StoredReceiptState) {
  if (typeof window === 'undefined') return;
  try {
    if (!state.meeting && !state.enquiry && !state.feedback) {
      window.localStorage.removeItem(RECEIPT_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function ConnectPage({
  profile,
  requestedTab,
}: {
  profile?: ProfileSettings;
  requestedTab?: ConnectTab;
}) {
  const [activeTab, setActiveTab] = useState<ConnectTab>(requestedTab ?? 'meeting');
  const [receipts, setReceipts] = useState<{
    meeting: ConnectReceipt | null;
    enquiry: ConnectReceipt | null;
    feedback: ConnectReceipt | null;
  }>({ meeting: null, enquiry: null, feedback: null });
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    const stored = readStoredReceipts();
    if (stored) {
      setActiveTab(requestedTab ?? stored.activeTab);
      setReceipts({
        meeting: stored.meeting,
        enquiry: stored.enquiry,
        feedback: stored.feedback,
      });
    } else if (requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  const persistState = (
    nextTab: ConnectTab,
    nextReceipts: {
      meeting: ConnectReceipt | null;
      enquiry: ConnectReceipt | null;
      feedback: ConnectReceipt | null;
    }
  ) => {
    setActiveTab(nextTab);
    setReceipts(nextReceipts);
    writeStoredReceipts({ activeTab: nextTab, ...nextReceipts });
  };

  const handleSuccess = (nextReceipt: ConnectReceipt) => {
    const tabKey: ConnectTab = nextReceipt.type;
    const nextReceipts = {
      ...receipts,
      [tabKey]: nextReceipt,
    };
    persistState(tabKey, nextReceipts);
  };

  const resetCurrentTab = () => {
    const nextReceipts = {
      ...receipts,
      [activeTab]: null,
    };
    persistState(activeTab, nextReceipts);
    setFormKey((prev) => prev + 1);
  };

  const activeReceipt = receipts[activeTab];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">
          Office of {profile?.fullName || 'Dr. Madhavan Nair Rajeevan'}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Contact &amp; Request a Time Slot
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Coordinate academic discussions, institutional collaborations, keynote invitations, or
          general correspondence with the Vice Chancellor’s Office.
        </p>
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Contact workflow type"
            className="flex w-full flex-col gap-1 border border-[#E5E0D5] bg-[#F2EFE8] p-1 sm:inline-flex sm:w-auto sm:flex-row sm:gap-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'meeting'}
              onClick={() => persistState('meeting', receipts)}
              className={`px-4 py-2.5 text-center text-sm font-medium transition-colors sm:py-2 sm:whitespace-nowrap ${
                activeTab === 'meeting'
                  ? 'bg-white text-[#14212B] shadow-xs'
                  : 'text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              Request a Meeting / Time Slot
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'enquiry'}
              onClick={() => persistState('enquiry', receipts)}
              className={`px-4 py-2.5 text-center text-sm font-medium transition-colors sm:py-2 sm:whitespace-nowrap ${
                activeTab === 'enquiry'
                  ? 'bg-white text-[#14212B] shadow-xs'
                  : 'text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              General Enquiry
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'feedback'}
              onClick={() => persistState('feedback', receipts)}
              className={`px-4 py-2.5 text-center text-sm font-medium transition-colors sm:py-2 sm:whitespace-nowrap ${
                activeTab === 'feedback'
                  ? 'bg-white text-[#14212B] shadow-xs'
                  : 'text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              Feedback &amp; Questions
            </button>
          </div>

          {activeReceipt ? (
            <div role="status" className="mt-6 border border-[#0F5C5E]/35 bg-white p-8">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#0F5C5E]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-[#0F5C5E]">
                    {activeReceipt.type === 'meeting'
                      ? 'Meeting Request Logged'
                      : activeReceipt.type === 'feedback'
                        ? 'Feedback / Question Received'
                        : 'Enquiry Received'}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-[#14212B]">
                    Reference:{' '}
                    <span className="font-mono tabular-nums">{activeReceipt.referenceCode}</span>
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
                    {activeReceipt.acknowledgement}
                  </p>
                  <p className="mt-3 text-xs text-[#4A5B68]">
                    Current Status:{' '}
                    <span className="font-medium text-[#14212B]">{activeReceipt.status}</span>
                  </p>
                  <button
                    type="button"
                    onClick={resetCurrentTab}
                    className="mt-6 border border-[#E5E0D5] bg-[#FBF9F4] px-4 py-2 text-sm font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                  >
                    Submit another request
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'meeting' ? (
            <MeetingRequestForm key={`mtg-${formKey}`} onSuccess={handleSuccess} />
          ) : activeTab === 'feedback' ? (
            <FeedbackForm key={`fb-${formKey}`} onSuccess={handleSuccess} />
          ) : (
            <GeneralEnquiryForm key={`enq-${formKey}`} onSuccess={handleSuccess} />
          )}
        </div>

        <ConnectSidebar profile={profile} />
      </div>
    </div>
  );
}
