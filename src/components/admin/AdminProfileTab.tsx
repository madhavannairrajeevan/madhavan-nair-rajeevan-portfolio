import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AssetDropzone } from './AssetDropzone';
import type {
  AssetRecord,
  CareerMilestone,
  EducationItem,
  ProfileHighlight,
  ProfileQuote,
  ProfileSettings,
  ScholarMetrics,
  VerificationStatus,
} from '../../shared/types';

export function AdminProfileTab({
  token,
  profile,
  assets,
  saving,
  onAssetCreated,
  onSaveProfile,
}: {
  token: string;
  profile: ProfileSettings | null;
  assets: AssetRecord[];
  saving: boolean;
  onAssetCreated?: (asset: AssetRecord) => void;
  onSaveProfile: (patch: Partial<ProfileSettings>) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [shortName, setShortName] = useState('');
  const [designation, setDesignation] = useState('');
  const [institution, setInstitution] = useState('');
  const [location, setLocation] = useState('');
  const [heroStatement, setHeroStatement] = useState('');
  const [biographyLead, setBiographyLead] = useState('');
  const [biographyParagraphsText, setBiographyParagraphsText] = useState('');
  const [researchPhilosophy, setResearchPhilosophy] = useState('');
  const [googleScholarUrl, setGoogleScholarUrl] = useState('');
  const [linkedInUrl, setLinkedInUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [xUrl, setXUrl] = useState('');
  const [officeEmailDisplay, setOfficeEmailDisplay] = useState('');
  const [officeAddressDisplay, setOfficeAddressDisplay] = useState('');
  const [portraitAssetId, setPortraitAssetId] = useState<string>('');
  const [cvAssetId, setCvAssetId] = useState<string>('');
  const [cvApprovedForPublic, setCvApprovedForPublic] = useState(false);

  const [highlights, setHighlights] = useState<ProfileHighlight[]>([]);
  const [quotes, setQuotes] = useState<ProfileQuote[]>([]);
  const [milestones, setMilestones] = useState<CareerMilestone[]>([]);
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [scholarMetrics, setScholarMetrics] = useState<ScholarMetrics>({
    peerReviewedPublications: 0,
    conferenceProceedings: 0,
    totalCitations: 0,
    hIndex: 0,
    i10Index: 0,
    asOfDate: '',
  });

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setShortName(profile.shortName || '');
    setDesignation(profile.designation || '');
    setInstitution(profile.institution || '');
    setLocation(profile.location || '');
    setHeroStatement(profile.heroStatement || '');
    setBiographyLead(profile.biographyLead || '');
    setBiographyParagraphsText((profile.biographyParagraphs || []).join('\n\n'));
    setResearchPhilosophy(profile.researchPhilosophy || '');
    setGoogleScholarUrl(profile.googleScholarUrl || '');
    setLinkedInUrl(profile.linkedInUrl || '');
    setFacebookUrl(profile.facebookUrl || '');
    setXUrl(profile.xUrl || '');
    setOfficeEmailDisplay(profile.officeEmailDisplay || '');
    setOfficeAddressDisplay(profile.officeAddressDisplay || '');
    setPortraitAssetId(profile.portraitAssetId || '');
    setCvAssetId(profile.cvAssetId || '');
    setCvApprovedForPublic(Boolean(profile.cvApprovedForPublic));
    setHighlights(profile.highlights ? [...profile.highlights] : []);
    setQuotes(profile.quotes ? [...profile.quotes] : []);
    setMilestones(profile.careerMilestones ? [...profile.careerMilestones] : []);
    setEducation(profile.education ? [...profile.education] : []);
    setScholarMetrics(
      profile.scholarMetrics || {
        peerReviewedPublications: 0,
        conferenceProceedings: 0,
        totalCitations: 0,
        hIndex: 0,
        i10Index: 0,
        asOfDate: '',
      }
    );
  }, [profile]);

  if (!profile) {
    return (
      <div className="border border-[#E5E0D5] bg-white p-8 text-sm text-[#4A5B68]">
        Loading official profile settings...
      </div>
    );
  }

  const imageAssets = assets.filter((a) => a.mimeType.startsWith('image/'));
  const documentAssets = assets.filter((a) => !a.mimeType.startsWith('image/'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const biographyParagraphs = biographyParagraphsText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    await onSaveProfile({
      fullName,
      shortName,
      designation,
      institution,
      location,
      heroStatement,
      biographyLead,
      biographyParagraphs,
      researchPhilosophy,
      googleScholarUrl,
      linkedInUrl,
      facebookUrl,
      xUrl,
      officeEmailDisplay,
      officeAddressDisplay,
      portraitAssetId: portraitAssetId || null,
      cvAssetId: cvAssetId || null,
      cvApprovedForPublic,
      highlights,
      quotes,
      careerMilestones: milestones,
      education,
      scholarMetrics,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-[#14212B]">
            Official Profile, Bio, Quotes &amp; CV
          </h1>
          <p className="mt-1 text-sm text-[#4A5B68]">
            Manage all public biography text, quotes, career milestones, Google Scholar metrics,
            official portrait, and CV PDF from the CMS.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </div>

      {/* Identity & Appointment */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <h2 className="font-serif text-xl font-medium text-[#14212B]">
          Identity &amp; Institutional Appointment
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-fullname" className="block text-xs font-medium text-[#14212B]">
              Full Name
            </label>
            <input
              id="prof-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-shortname" className="block text-xs font-medium text-[#14212B]">
              Short Name (Header)
            </label>
            <input
              id="prof-shortname"
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="prof-designation" className="block text-xs font-medium text-[#14212B]">
              Designation Line
            </label>
            <input
              id="prof-designation"
              type="text"
              required
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-institution" className="block text-xs font-medium text-[#14212B]">
              Institution
            </label>
            <input
              id="prof-institution"
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-location" className="block text-xs font-medium text-[#14212B]">
              Location
            </label>
            <input
              id="prof-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="prof-address" className="block text-xs font-medium text-[#14212B]">
              Office Address Display
            </label>
            <input
              id="prof-address"
              type="text"
              value={officeAddressDisplay}
              onChange={(e) => setOfficeAddressDisplay(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="prof-office-email" className="block text-xs font-medium text-[#14212B]">
              Public Office Email (Displayed on Contact Page)
            </label>
            <input
              id="prof-office-email"
              type="text"
              value={officeEmailDisplay}
              onChange={(e) => setOfficeEmailDisplay(e.target.value)}
              placeholder="e.g. vc.office@atriauniversity.edu.in"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Portrait, CV & External Profiles */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <h2 className="font-serif text-xl font-medium text-[#14212B]">
          Official Portrait, CV &amp; External Links
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-portrait" className="block text-xs font-medium text-[#14212B]">
              Official Portrait (Media Library)
            </label>
            <select
              id="prof-portrait"
              value={portraitAssetId}
              onChange={(e) => setPortraitAssetId(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            >
              <option value="">No portrait selected</option>
              {imageAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.originalName}
                </option>
              ))}
            </select>
            <div className="mt-2">
              <AssetDropzone
                compact
                token={token}
                category="portrait"
                accept=".jpg,.jpeg,.png,.webp"
                label="Drag & drop portrait image here, or click to upload"
                hint="JPG, PNG, or WebP (max 15 MB)"
                onUploaded={(asset) => {
                  onAssetCreated?.(asset);
                  setPortraitAssetId(asset.id);
                }}
              />
            </div>
          </div>
          <div>
            <label htmlFor="prof-cv" className="block text-xs font-medium text-[#14212B]">
              Official CV File (Media Library)
            </label>
            <select
              id="prof-cv"
              value={cvAssetId}
              onChange={(e) => setCvAssetId(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            >
              <option value="">None selected</option>
              {documentAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.originalName}
                </option>
              ))}
            </select>
            <div className="mt-2">
              <AssetDropzone
                compact
                token={token}
                category="cv"
                accept=".pdf"
                label="Drag & drop CV PDF here, or click to upload"
                hint="PDF only (max 15 MB)"
                onUploaded={(asset) => {
                  onAssetCreated?.(asset);
                  setCvAssetId(asset.id);
                }}
              />
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs text-[#14212B]">
              <input
                type="checkbox"
                checked={cvApprovedForPublic}
                onChange={(e) => setCvApprovedForPublic(e.target.checked)}
                className="h-4 w-4 accent-[#0F5C5E]"
              />
              <span>Approve Official CV for public download on About page</span>
            </label>
          </div>
          <div>
            <label htmlFor="prof-scholar" className="block text-xs font-medium text-[#14212B]">
              Google Scholar URL
            </label>
            <input
              id="prof-scholar"
              type="url"
              value={googleScholarUrl}
              onChange={(e) => setGoogleScholarUrl(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-linkedin" className="block text-xs font-medium text-[#14212B]">
              LinkedIn URL
            </label>
            <input
              id="prof-linkedin"
              type="url"
              value={linkedInUrl}
              onChange={(e) => setLinkedInUrl(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-facebook" className="block text-xs font-medium text-[#14212B]">
              Facebook URL
            </label>
            <input
              id="prof-facebook"
              type="url"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              placeholder="https://www.facebook.com/..."
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-x" className="block text-xs font-medium text-[#14212B]">
              X (Twitter) URL
            </label>
            <input
              id="prof-x"
              type="url"
              value={xUrl}
              onChange={(e) => setXUrl(e.target.value)}
              placeholder="https://x.com/..."
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Hero, Biography & Primary Philosophy Quote */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <h2 className="font-serif text-xl font-medium text-[#14212B]">
          Biography &amp; Research Philosophy
        </h2>
        <div>
          <label htmlFor="prof-hero" className="block text-xs font-medium text-[#14212B]">
            Home Hero Statement
          </label>
          <textarea
            id="prof-hero"
            rows={3}
            value={heroStatement}
            onChange={(e) => setHeroStatement(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="prof-bio-lead" className="block text-xs font-medium text-[#14212B]">
            Biography Lead Paragraph
          </label>
          <textarea
            id="prof-bio-lead"
            rows={2}
            value={biographyLead}
            onChange={(e) => setBiographyLead(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="prof-bio-paras" className="block text-xs font-medium text-[#14212B]">
            Biography Body Paragraphs (separate paragraphs with a blank line)
          </label>
          <textarea
            id="prof-bio-paras"
            rows={8}
            value={biographyParagraphsText}
            onChange={(e) => setBiographyParagraphsText(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="prof-philosophy" className="block text-xs font-medium text-[#14212B]">
            Primary Research Philosophy Pull Quote
          </label>
          <textarea
            id="prof-philosophy"
            rows={3}
            value={researchPhilosophy}
            onChange={(e) => setResearchPhilosophy(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
      </section>

      {/* Home Highlights Strip */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-medium text-[#14212B]">
            Home Page Highlights Strip
          </h2>
          <button
            type="button"
            onClick={() => setHighlights((prev) => [...prev, { label: '', value: '' }])}
            className="inline-flex items-center gap-1 border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Highlight</span>
          </button>
        </div>
        <div className="space-y-3">
          {highlights.map((item, idx) => (
            <div key={idx} className="grid gap-3 sm:grid-cols-12 sm:items-center">
              <input
                type="text"
                placeholder="Label (e.g. Current Appointment)"
                value={item.label}
                onChange={(e) =>
                  setHighlights((prev) =>
                    prev.map((h, i) => (i === idx ? { ...h, label: e.target.value } : h))
                  )
                }
                className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-xs sm:col-span-4"
              />
              <input
                type="text"
                placeholder="Value (e.g. Vice Chancellor, Atria University)"
                value={item.value}
                onChange={(e) =>
                  setHighlights((prev) =>
                    prev.map((h, i) => (i === idx ? { ...h, value: e.target.value } : h))
                  )
                }
                className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-xs sm:col-span-7"
              />
              <button
                type="button"
                aria-label="Remove highlight"
                onClick={() => setHighlights((prev) => prev.filter((_, i) => i !== idx))}
                className="inline-flex h-8 w-8 items-center justify-center text-[#4A5B68] hover:text-[#B91C1C]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Quotes & Reflections */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl font-medium text-[#14212B]">
              Quotes &amp; Reflections
            </h2>
            <p className="text-xs text-[#4A5B68]">
              Displayed on the About page alongside the official biography.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setQuotes((prev) => [
                ...prev,
                {
                  id: `qt-${Date.now()}`,
                  text: '',
                  attribution: '',
                  imageAssetId: null,
                  verificationStatus: 'verified',
                },
              ])
            }
            className="inline-flex items-center gap-1 border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Quote</span>
          </button>
        </div>
        <div className="space-y-4">
          {quotes.map((q, idx) => (
            <div key={q.id || idx} className="space-y-3 border border-[#E5E0D5] bg-[#FBF9F4] p-4">
              <div className="flex items-start justify-between gap-3">
                <textarea
                  rows={2}
                  placeholder="Quote text..."
                  value={q.text}
                  onChange={(e) =>
                    setQuotes((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                    )
                  }
                  className="w-full border border-[#E5E0D5] bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  aria-label="Remove quote"
                  onClick={() => setQuotes((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#4A5B68] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Attribution / Source (optional)"
                  value={q.attribution || ''}
                  onChange={(e) =>
                    setQuotes((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, attribution: e.target.value } : item
                      )
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-2 text-xs"
                />
                <div className="space-y-2">
                  <select
                    value={q.imageAssetId || ''}
                    onChange={(e) =>
                      setQuotes((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, imageAssetId: e.target.value || null } : item
                        )
                      )
                    }
                    className="w-full border border-[#E5E0D5] bg-white px-3 py-2 text-xs"
                  >
                    <option value="">No attached image</option>
                    {imageAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.originalName}
                      </option>
                    ))}
                  </select>
                  <AssetDropzone
                    compact
                    token={token}
                    category="image"
                    accept=".jpg,.jpeg,.png,.webp"
                    label="Drop quote image"
                    onUploaded={(asset) => {
                      onAssetCreated?.(asset);
                      setQuotes((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, imageAssetId: asset.id } : item
                        )
                      );
                    }}
                  />
                </div>
                <select
                  value={q.verificationStatus}
                  onChange={(e) =>
                    setQuotes((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, verificationStatus: e.target.value as VerificationStatus }
                          : item
                      )
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-2 text-xs"
                >
                  <option value="verified">Verified</option>
                  <option value="pending_office_review">Pending Office Review</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Google Scholar Metrics */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <h2 className="font-serif text-xl font-medium text-[#14212B]">
          Google Scholar Metrics (from CV)
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="sm-pub" className="block text-xs font-medium text-[#14212B]">
              Peer-Reviewed Publications
            </label>
            <input
              id="sm-pub"
              type="number"
              min={0}
              value={scholarMetrics.peerReviewedPublications}
              onChange={(e) =>
                setScholarMetrics((prev) => ({
                  ...prev,
                  peerReviewedPublications: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="sm-conf" className="block text-xs font-medium text-[#14212B]">
              Conference Proceedings
            </label>
            <input
              id="sm-conf"
              type="number"
              min={0}
              value={scholarMetrics.conferenceProceedings}
              onChange={(e) =>
                setScholarMetrics((prev) => ({
                  ...prev,
                  conferenceProceedings: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="sm-cit" className="block text-xs font-medium text-[#14212B]">
              Total Citations
            </label>
            <input
              id="sm-cit"
              type="number"
              min={0}
              value={scholarMetrics.totalCitations}
              onChange={(e) =>
                setScholarMetrics((prev) => ({
                  ...prev,
                  totalCitations: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="sm-h" className="block text-xs font-medium text-[#14212B]">
              h-Index
            </label>
            <input
              id="sm-h"
              type="number"
              min={0}
              value={scholarMetrics.hIndex}
              onChange={(e) =>
                setScholarMetrics((prev) => ({ ...prev, hIndex: Number(e.target.value) || 0 }))
              }
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="sm-i10" className="block text-xs font-medium text-[#14212B]">
              i10-Index
            </label>
            <input
              id="sm-i10"
              type="number"
              min={0}
              value={scholarMetrics.i10Index}
              onChange={(e) =>
                setScholarMetrics((prev) => ({ ...prev, i10Index: Number(e.target.value) || 0 }))
              }
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="sm-date" className="block text-xs font-medium text-[#14212B]">
              As of Date
            </label>
            <input
              id="sm-date"
              type="text"
              placeholder="08 December 2026"
              value={scholarMetrics.asOfDate}
              onChange={(e) =>
                setScholarMetrics((prev) => ({ ...prev, asOfDate: e.target.value }))
              }
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Career Milestones */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-medium text-[#14212B]">Career History</h2>
          <button
            type="button"
            onClick={() =>
              setMilestones((prev) => [
                {
                  id: `cm-${Date.now()}`,
                  period: '',
                  role: '',
                  institution: '',
                  location: '',
                  summary: '',
                  verificationStatus: 'verified',
                },
                ...prev,
              ])
            }
            className="inline-flex items-center gap-1 border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Position</span>
          </button>
        </div>
        <div className="space-y-4">
          {milestones.map((m, idx) => (
            <div key={m.id || idx} className="space-y-2.5 border border-[#E5E0D5] bg-[#FBF9F4] p-4">
              <div className="grid gap-3 sm:grid-cols-12">
                <input
                  type="text"
                  placeholder="Period (e.g. 02 Dec 2023 – Present)"
                  value={m.period}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, period: e.target.value } : item))
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-1.5 font-mono text-xs sm:col-span-4"
                />
                <input
                  type="text"
                  placeholder="Role / Title"
                  value={m.role}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item))
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs sm:col-span-7"
                />
                <button
                  type="button"
                  aria-label="Remove position"
                  onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex h-8 w-8 items-center justify-center text-[#4A5B68] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Institution"
                  value={m.institution}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, institution: e.target.value } : item
                      )
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Location"
                  value={m.location}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, location: e.target.value } : item
                      )
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs"
                />
                <select
                  value={m.verificationStatus}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, verificationStatus: e.target.value as VerificationStatus }
                          : item
                      )
                    )
                  }
                  className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs"
                >
                  <option value="verified">Verified</option>
                  <option value="pending_office_review">Pending Office Review</option>
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Role summary"
                value={m.summary}
                onChange={(e) =>
                  setMilestones((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, summary: e.target.value } : item))
                  )
                }
                className="w-full border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Education */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-medium text-[#14212B]">Education</h2>
          <button
            type="button"
            onClick={() =>
              setEducation((prev) => [
                ...prev,
                {
                  degree: '',
                  institution: '',
                  year: '',
                  notes: '',
                  verificationStatus: 'verified',
                },
              ])
            }
            className="inline-flex items-center gap-1 border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Degree</span>
          </button>
        </div>
        <div className="space-y-3">
          {education.map((edu, idx) => (
            <div key={idx} className="grid gap-3 border border-[#E5E0D5] bg-[#FBF9F4] p-4 sm:grid-cols-12">
              <input
                type="text"
                placeholder="Year"
                value={edu.year}
                onChange={(e) =>
                  setEducation((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, year: e.target.value } : item))
                  )
                }
                className="border border-[#E5E0D5] bg-white px-3 py-1.5 font-mono text-xs sm:col-span-2"
              />
              <input
                type="text"
                placeholder="Degree"
                value={edu.degree}
                onChange={(e) =>
                  setEducation((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, degree: e.target.value } : item))
                  )
                }
                className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs sm:col-span-4"
              />
              <input
                type="text"
                placeholder="Institution"
                value={edu.institution}
                onChange={(e) =>
                  setEducation((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, institution: e.target.value } : item
                    )
                  )
                }
                className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs sm:col-span-5"
              />
              <button
                type="button"
                aria-label="Remove degree"
                onClick={() => setEducation((prev) => prev.filter((_, i) => i !== idx))}
                className="inline-flex h-8 w-8 items-center justify-center text-[#4A5B68] hover:text-[#B91C1C]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <input
                type="text"
                placeholder="Notes (optional)"
                value={edu.notes || ''}
                onChange={(e) =>
                  setEducation((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, notes: e.target.value } : item))
                  )
                }
                className="border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs sm:col-span-12"
              />
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#0F5C5E] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </div>
    </form>
  );
}
