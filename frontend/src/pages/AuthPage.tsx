import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, KeyRound } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/format';

const COLOR_SWATCHES = ['#173B34', '#1E3A5F', '#312E48', '#5C3A21', '#2E4F4F', '#1F2428'];

export function AuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { signIn, registerBusiness, switchDemoBusiness, publicBusinesses } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(
    params.get('mode') === 'register' ? 'register' : 'login'
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login form
  const [email, setEmail] = useState('demo@korahome.co');
  const [password, setPassword] = useState('demo1234');

  // Register form (Step 1: Business Registration & Setup)
  const [bizName, setBizName] = useState('');
  const [industry, setIndustry] = useState('E-commerce & Retail');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [botName, setBotName] = useState('');
  const [botGreeting, setBotGreeting] = useState('');
  const [accentColor, setAccentColor] = useState('#173B34');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerBusiness({
        business_name: bizName,
        industry,
        website_url: websiteUrl,
        owner_name: ownerName,
        email: regEmail,
        password: regPassword,
        bot_name: botName || undefined,
        bot_greeting: botGreeting || undefined,
        accent_color: accentColor,
      });
      navigate('/dashboard/embed');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuick = async (slug: string) => {
    setError('');
    setSubmitting(true);
    try {
      await switchDemoBusiness(slug);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not open workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#15171A] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left column: Form */}
          <div className="lg:col-span-7 card-paper rounded-2xl p-6 sm:p-8">
            <div className="inline-flex rounded-lg border border-[#DCD8CF] bg-[#F5F3EE] p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={cn(
                  'px-4 py-1.5 rounded-md text-[13px] font-semibold transition-colors',
                  mode === 'login' ? 'bg-white text-[#15171A] shadow-xs' : 'text-[#5C6166]'
                )}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={cn(
                  'px-4 py-1.5 rounded-md text-[13px] font-semibold transition-colors',
                  mode === 'register' ? 'bg-white text-[#15171A] shadow-xs' : 'text-[#5C6166]'
                )}
              >
                Register business
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-[#F2CBC2] bg-[#FDF1EE] px-3.5 py-2.5 text-[13px] text-[#9E2E1A]">
                {error}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
                    Business dashboard sign in
                  </h1>
                  <p className="text-[13.5px] text-[#5C6166] mt-1">
                    Access your organization’s complaints, analytics, embed snippet, and urgency rules.
                  </p>
                </div>

                <div className="pt-2 space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Work email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3.5 py-2.5 text-[13.5px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3.5 py-2.5 text-[13.5px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-[14px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] disabled:opacity-50 transition-colors"
                >
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Signing in...' : 'Sign in to workspace'}
                </button>

                <p className="text-[12px] text-[#72777D] text-center">
                  Seeded demo password for all sample companies is{' '}
                  <code className="font-mono bg-[#F2F0EA] px-1.5 py-0.5 rounded">demo1234</code>.
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#173B34] font-semibold">
                    Workflow Step 01
                  </span>
                  <h1 className="text-[24px] font-semibold tracking-[-0.02em] mt-0.5">
                    Register a new business workspace
                  </h1>
                  <p className="text-[13.5px] text-[#5C6166] mt-1">
                    Generates a dedicated tenant database space, default urgency rules, and a unique JavaScript embed key.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Business name *
                    </label>
                    <input
                      type="text"
                      required
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      placeholder="e.g. Cedar Roast Coffee"
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Industry
                    </label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    >
                      <option>E-commerce &amp; Retail</option>
                      <option>Logistics &amp; Courier</option>
                      <option>SaaS &amp; FinTech</option>
                      <option>Service Provider</option>
                      <option>Healthcare &amp; Wellness</option>
                      <option>Education / EdTech</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Your full name *
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Swayam Talekar"
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Website URL
                    </label>
                    <input
                      type="text"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://cedarroast.example"
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Admin email *
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3F4449] mb-1">
                      Password (min 6 chars) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#EAE7DF] space-y-3">
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#666B70]">
                    Initial chatbot setup (optional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
                    <div>
                      <label className="block text-[12px] font-medium text-[#4A4F55] mb-1">
                        Chatbot name
                      </label>
                      <input
                        type="text"
                        value={botName}
                        onChange={(e) => setBotName(e.target.value)}
                        placeholder={bizName ? `${bizName.split(' ')[0]} Assistant` : 'Support Assistant'}
                        className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#4A4F55] mb-1">
                        Widget accent color
                      </label>
                      <div className="flex items-center gap-2">
                        {COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setAccentColor(hex)}
                            className={cn(
                              'w-7 h-7 rounded-full border-2 transition-transform',
                              accentColor === hex ? 'border-[#15171A] scale-110' : 'border-white'
                            )}
                            style={{ backgroundColor: hex }}
                            aria-label={`Select color ${hex}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#4A4F55] mb-1">
                      Welcome greeting
                    </label>
                    <input
                      type="text"
                      value={botGreeting}
                      onChange={(e) => setBotGreeting(e.target.value)}
                      placeholder="Hi! How can we help with your order or experience today?"
                      className="w-full rounded-lg border border-[#D4D0C6] bg-white px-3 py-2 text-[13px] focus:outline-none focus:border-[#173B34]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-[14px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24] disabled:opacity-50 transition-colors"
                >
                  <Building2 className="w-4 h-4" />
                  {submitting ? 'Creating workspace...' : 'Create workspace & get embed code'}
                </button>
              </form>
            )}
          </div>

          {/* Right column: One-click seeded demo workspaces */}
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#5F646A]">
              Quick demo workspaces (1-click)
            </div>
            <p className="text-[13.5px] text-[#565B61] leading-relaxed">
              Evaluating ECHOSENSE? Jump directly into any pre-seeded business workspace to see isolated complaints, trends, and audit trails.
            </p>
            <div className="space-y-2.5">
              {publicBusinesses.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoQuick(b.slug)}
                  className="w-full text-left card-paper rounded-xl p-4 hover:border-[#173B34] transition-colors flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: b.accent_color }}
                      />
                      <span className="text-[14.5px] font-semibold text-[#15171A] truncate">
                        {b.name}
                      </span>
                      {!b.is_demo && (
                        <span className="text-[10px] font-mono bg-[#EBF2EF] text-[#173B34] px-1.5 py-0.5 rounded">
                          Custom
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-[#6B7076] mt-0.5">
                      {b.industry} · <span className="tabular">{b.ticket_count ?? 0} tickets</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#7D8288] group-hover:text-[#173B34] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              ))}
            </div>
            <div className="pt-2">
              <Link
                to="/demo"
                className="text-[13px] font-medium text-[#173B34] hover:underline"
              >
                Or open the split-screen live walkthrough →
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
