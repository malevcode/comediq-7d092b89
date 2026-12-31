/** Host "Event Settings": the same list Partiful shows, one panel per row. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, Camera, ChevronLeft, ChevronRight, Crown, DollarSign, FileText, Globe, HelpCircle, Lock, Mail, MessageSquare, Users } from 'lucide-react';
import { money, type State } from './state';

export type Panel = '' | 'hosts' | 'rsvp' | 'cost' | 'questions' | 'audience' | 'privacy' | 'album' | 'reminders';
type Props = { s: State; set: (p: Partial<State>) => void; panel: Panel; setPanel: (p: Panel) => void; onShare: () => void };

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="fz-check">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Settings({ s, set, panel, setPanel, onShare }: Props) {
  const [newHost, setNewHost] = useState('');
  const rows: Array<[Panel, string, typeof Crown, string]> = [
    ['hosts', 'Manage Hosts', Crown, ''],
    ['rsvp', 'RSVP Options', Users, ''],
    ['cost', 'Cost Per Person', DollarSign, s.costMode === 'off' ? 'Off' : s.costMode === 'any' ? 'Any amount' : money(s.cost)],
    ['questions', 'Questionnaire', FileText, s.questions.length ? String(s.questions.length) : 'Off'],
    ['audience', 'Audience', Globe, { public: 'Public', link: 'Link only', private: 'Private' }[s.audience]],
    ['privacy', 'Display & Privacy', Lock, ''],
    ['album', 'Photo Album', Camera, s.album ? '' : 'Off'],
    ['reminders', 'Auto-Reminders', AlarmClock, s.reminders ? 'On' : 'Off'],
  ];

  if (!panel) {
    return (
      <>
        <p className="fz-soft">General</p>
        <div className="fz-list">
          {rows.map(([id, label, Icon, value]) => (
            <button key={id} type="button" onClick={() => setPanel(id)}>
              <Icon size={20} /><span>{label}</span><em>{value}</em><ChevronRight size={18} />
            </button>
          ))}
        </div>
        <p className="fz-soft">Get help</p>
        <div className="fz-list">
          <Link to="/support"><HelpCircle size={20} /><span>Help Center</span><em /><ChevronRight size={18} /></Link>
          <a href="mailto:bookings@comediq.com?subject=Feedback%20on%20Fancy"><MessageSquare size={20} /><span>Send feedback</span><em /><ChevronRight size={18} /></a>
          <a href="mailto:bookings@comediq.com?subject=Help%20with%20my%20event"><Mail size={20} /><span>Contact support</span><em /><ChevronRight size={18} /></a>
        </div>
      </>
    );
  }

  const text = (label: string, k: 'venmo' | 'cashapp' | 'paypal' | 'gofundme' | 'password', placeholder = '') => (
    <label>{label}<input type="text" value={s[k]} placeholder={placeholder} onChange={(e) => set({ [k]: e.target.value })} /></label>
  );
  const flag = (label: string, k: 'rsvps' | 'allowMaybe' | 'allowInterested' | 'waitlist' | 'approval' | 'plusNamesRequired' | 'mutualInvites' | 'showGuests' | 'showCount' | 'showTimes' | 'hideLocation' | 'album' | 'guestUploads' | 'reminders' | 'weekly') => (
    <Check label={label} value={s[k]} onChange={(v) => set({ [k]: v })} />
  );
  const num = (label: string, value: number, max: number, onChange: (n: number) => void, step = 1) => (
    <label>{label}<input type="number" inputMode="decimal" min={0} max={max} step={step} value={value || ''} onChange={(e) => onChange(Math.min(max, Math.max(0, Number(e.target.value) || 0)))} /></label>
  );

  return (
    <>
      <button type="button" className="fz-btn" onClick={() => setPanel('')}><ChevronLeft size={18} />All settings</button>
      {panel === 'hosts' && (
        <>
          {s.hostList.map((h, i) => (
            <div key={i} className="fz-row">
              <input type="text" aria-label={`Host ${i + 1} name`} value={h} onChange={(e) => set({ hostList: s.hostList.map((x, j) => (j === i ? e.target.value : x)) })} />
              <button type="button" className="fz-btn" onClick={() => set({ hostList: s.hostList.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <div className="fz-row">
            <input type="text" aria-label="New co-host name" placeholder="Co-host name" value={newHost} onChange={(e) => setNewHost(e.target.value)} />
            <button type="button" className="fz-btn" onClick={() => { if (newHost.trim()) set({ hostList: [...s.hostList, newHost.trim()] }); setNewHost(''); }}>Add</button>
          </div>
          <label>Host line shown on the page<input type="text" value={s.hostName} onChange={(e) => set({ hostName: e.target.value })} /></label>
          <button type="button" className="fz-btn" onClick={onShare}>Copy co-host link</button>
        </>
      )}
      {panel === 'rsvp' && (
        <>
          {flag('RSVPs on', 'rsvps')}
          {flag('Allow Maybe', 'allowMaybe')}
          {flag('Allow Interested', 'allowInterested')}
          {num('Max spots (empty for no limit)', s.capacity, 1000, (capacity) => set({ capacity }))}
          {flag('Waitlist when full', 'waitlist')}
          {flag('Approve each guest', 'approval')}
          {num('Plus ones per guest', s.plusMax, 10, (plusMax) => set({ plusMax }))}
          {flag('Require plus one names', 'plusNamesRequired')}
          {flag('Guests can invite mutuals', 'mutualInvites')}
          {flag('Repeats weekly', 'weekly')}
        </>
      )}
      {panel === 'cost' && (
        <>
          <label>Chip in<select value={s.costMode} onChange={(e) => set({ costMode: e.target.value as State['costMode'] })}>
            <option value="off">Off</option><option value="fixed">Required amount</option><option value="any">Pay what you can</option>
          </select></label>
          {s.costMode !== 'off' && (
            <>
              {num(s.costMode === 'fixed' ? 'Cost per person (USD)' : 'Suggested amount (USD)', s.cost, 10000, (cost) => set({ cost }), 0.01)}
              {text('Venmo handle', 'venmo', '@name')}
              {text('Cash App cashtag', 'cashapp', '$name')}
              {text('PayPal.me name', 'paypal')}
              {text('GoFundMe link', 'gofundme', 'https://')}
              <p className="fz-soft">Guests pay you directly in those apps. Comediq takes no fee and cannot confirm a payment arrived. These buttons open the real apps.</p>
            </>
          )}
          <p className="fz-soft">Selling verified tickets needs Stripe payouts to hosts. Not built yet.</p>
        </>
      )}
      {panel === 'questions' && (
        <>
          {s.questions.map((q) => (
            <div key={q.id} className="fz-post">
              <input type="text" aria-label="Question" placeholder="Your question" value={q.text} onChange={(e) => set({ questions: s.questions.map((x) => (x.id === q.id ? { ...x, text: e.target.value } : x)) })} />
              <Check label="Required" value={q.required} onChange={(required) => set({ questions: s.questions.map((x) => (x.id === q.id ? { ...x, required } : x)) })} />
              <button type="button" className="fz-btn" onClick={() => set({ questions: s.questions.filter((x) => x.id !== q.id) })}>Remove question</button>
            </div>
          ))}
          <button type="button" className="fz-btn" onClick={() => set({ questions: [...s.questions, { id: Date.now(), text: '', required: false }] })}>Add a question</button>
        </>
      )}
      {panel === 'audience' && (
        <label>Who can find this event?<select value={s.audience} onChange={(e) => set({ audience: e.target.value as State['audience'] })}>
          <option value="public">Public</option><option value="link">Anyone with the link</option><option value="private">Private, invite only</option>
        </select></label>
      )}
      {panel === 'privacy' && (
        <>
          {flag('Show guest list', 'showGuests')}
          {flag('Show guest and spot counts', 'showCount')}
          {flag('Show activity times', 'showTimes')}
          {flag('Hide full address until RSVP', 'hideLocation')}
          {text('Page password', 'password')}
          <p className="fz-soft">In this preview the password only covers the screen. It is not real security.</p>
        </>
      )}
      {panel === 'album' && (<>{flag('Photo album on', 'album')}{flag('Guests can add photos', 'guestUploads')}</>)}
      {panel === 'reminders' && (<>{flag('Auto-reminders on', 'reminders')}<p className="fz-soft">Sending real reminders needs texts or email. The preview sends none.</p></>)}
    </>
  );
}
