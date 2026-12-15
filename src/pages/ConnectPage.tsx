import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ConnectSidebar } from '../components/connect/ConnectSidebar';
import { GeneralEnquiryForm } from '../components/connect/GeneralEnquiryForm';
import {
  MeetingRequestForm,
  type ConnectReceipt,
} from '../components/connect/MeetingRequestForm';
import type { ProfileSettings } from '../shared/types';

type ConnectTab = 'meeting' | 'enquiry';

export function ConnectPage({ profile }: { profile?: ProfileSettings }) {
  const [activeTab, setActiveTab] = useState<ConnectTab>('meeting');
  const [receipt, setReceipt] = useState<ConnectReceipt | null>(null);
  const [formKey, setFormKey] = useState(0);

  const resetForms = () => {
    setReceipt(null);
    setFormKey((prev) => prev + 1);
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">
          Office of {profile?.fullName || 'the Vice Chancellor'}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Connect &amp; Request a Time Slot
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
            aria-label="Connect workflow type"
            className="flex w-full flex-col gap-1 border border-[#E5E0D5] bg-[#F2EFE8] p-1 sm:inline-flex sm:w-auto sm:flex-row sm:gap-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'meeting'}
              onClick={() => {
                setActiveTab('meeting');
                setReceipt(null);
              }}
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
              onClick={() => {
                setActiveTab('enquiry');
                setReceipt(null);
              }}
              className={`px-4 py-2.5 text-center text-sm font-medium transition-colors sm:py-2 sm:whitespace-nowrap ${
                activeTab === 'enquiry'
                  ? 'bg-white text-[#14212B] shadow-xs'
                  : 'text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              General Enquiry
            </button>
          </div>

          {receipt ? (
            <div role="status" className="mt-6 border border-[#0F5C5E]/35 bg-white p-8">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#0F5C5E]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-[#0F5C5E]">
                    {receipt.type === 'meeting' ? 'Meeting Request Logged' : 'Enquiry Received'}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-[#14212B]">
                    Reference:{' '}
                    <span className="font-mono tabular-nums">{receipt.referenceCode}</span>
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
                    {receipt.acknowledgement}
                  </p>
                  <p className="mt-3 text-xs text-[#4A5B68]">
                    Current Status:{' '}
                    <span className="font-medium text-[#14212B]">{receipt.status}</span>
                  </p>
                  <button
                    type="button"
                    onClick={resetForms}
                    className="mt-6 border border-[#E5E0D5] bg-[#FBF9F4] px-4 py-2 text-sm font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                  >
                    Submit another request
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'meeting' ? (
            <MeetingRequestForm key={`mtg-${formKey}`} onSuccess={setReceipt} />
          ) : (
            <GeneralEnquiryForm key={`enq-${formKey}`} onSuccess={setReceipt} />
          )}
        </div>

        <ConnectSidebar profile={profile} />
      </div>
    </div>
  );
}
