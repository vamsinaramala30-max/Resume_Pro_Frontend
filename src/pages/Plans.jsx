import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSeo } from '../lib/seo.js';
import { Check, Crown, ArrowRight, Loader2, ShieldCheck, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { StaggerGrid, StaggerItem } from '../components/ui/MotionPrimitives.jsx';
import { EDITORIAL_EASE, isMotionDomAvailable } from '../lib/motionConfig.js';
import { apiGetPlans, apiPaymentCreateOrder, apiPaymentVerify } from '../lib/apiPayment.js';
import { useAuth, updateAuthUser } from '../lib/authStore.js';
import { useToasts } from '../lib/toastStore.js';
import { isPremiumUser, isFounderUser } from '../lib/premium.js';

const PLAN_COMPARISON_ROWS = [
  ['Cloud-saved resumes', 'Up to 3', 'Unlimited & duplicates'],
  ['Template library', '3 ATS-safe Free templates', 'All 9 Free + Premium templates'],
  ['AI assistant quota', '10 requests / day', '150 requests / day'],
  ['Version history', 'Current draft only', 'Version snapshots & restore'],
  ['Exports & live preview', 'PDF & print export', 'PDF, DOCX & split-screen preview'],
  ['Annual billing benefit', '—', '33% savings on Pro Yearly'],
];

const FALLBACK_CATALOG = {
  currency: 'INR',
  symbol: '₹',
  razorpayEnabled: false,
  plans: [
    {
      id: 'FREE',
      dbPlan: 'FREE',
      name: 'Starter',
      billingCycle: 'forever',
      amountMajor: 0,
      symbol: '₹',
      description: 'Build clean ATS-ready resumes and export PDFs.',
      features: [
        'Up to 3 cloud-saved resumes',
        '3 ATS-safe Free templates',
        'Live split-screen A4 preview',
        'PDF & print export',
        '10 AI assistant requests/day',
      ],
    },
    {
      id: 'PRO_MONTHLY',
      dbPlan: 'PRO',
      name: 'Pro Monthly',
      billingCycle: 'monthly',
      amountMajor: 999,
      symbol: '₹',
      popular: true,
      description: 'Full template library, higher AI limits, and version snapshots.',
      features: [
        'Unlimited cloud resumes & duplicates',
        'All 9 Free + Premium templates',
        '150 AI requests/day',
        'Resume version snapshots & restore',
        'AI summary, bullet rewrite & ATS analysis',
      ],
    },
    {
      id: 'PRO_YEARLY',
      dbPlan: 'PRO',
      name: 'Pro Yearly',
      billingCycle: 'yearly',
      amountMajor: 7999,
      symbol: '₹',
      description: 'Best value for year-round job search and career growth.',
      features: [
        'Everything in Pro Monthly for 12 months',
        '33% savings vs monthly billing',
        'Unlimited cloud resumes & version history',
        'Priority support',
      ],
    },
  ],
};

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Plans() {
  useSeo({
    title: 'Plans & Pricing | Resume PRO',
    description: 'Start free in INR or upgrade to Resume PRO for unlimited cloud resumes, premium templates, and higher AI quotas.',
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : undefined,
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { addToast } = useToasts();

  const [catalog, setCatalog] = useState(FALLBACK_CATALOG);
  const [busyPlanId, setBusyPlanId] = useState('');
  const [showComparison, setShowComparison] = useState(false);
  const premium = isPremiumUser(user);
  const founder = isFounderUser(user);
  const currentTier = String(user?.entitlementTier || '').toUpperCase();
  const canAnimate = isMotionDomAvailable();

  const comparisonMatrix = (
    <div className="overflow-x-auto pb-4 pt-2">
      <table className="w-full min-w-[460px] text-left text-xs sm:text-sm border-collapse">
        <thead>
          <tr className="border-b border-border text-muted font-mono text-[11px] uppercase">
            <th className="py-2.5 pr-4 font-medium">Capability</th>
            <th className="py-2.5 px-4 font-medium">Starter (Free)</th>
            <th className="py-2.5 pl-4 font-medium text-primary-text">Pro Monthly / Yearly</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {PLAN_COMPARISON_ROWS.map(([capability, freeVal, proVal]) => (
            <tr key={capability}>
              <td className="py-2.5 pr-4 font-medium text-foreground">{capability}</td>
              <td className="py-2.5 px-4 text-muted">{freeVal}</td>
              <td className="py-2.5 pl-4 text-foreground">{proVal}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  useEffect(() => {
    let active = true;
    apiGetPlans()
      .then((res) => {
        if (active && Array.isArray(res?.plans) && res.plans.length > 0) {
          setCatalog(res);
        }
      })
      .catch(() => {
        // Keep INR fallback catalog if backend unreachable
      });
    return () => { active = false; };
  }, []);

  const handleCheckout = async (plan) => {
    if (plan.id === 'FREE') {
      navigate(user ? '/builder' : '/auth');
      return;
    }

    if (!token || !user) {
      addToast('info', 'Sign in required', 'Please sign in before upgrading to Pro.');
      navigate('/auth', { state: { from: '/plans' } });
      return;
    }

    if (founder) {
      addToast('info', 'Founder Lifetime Active', 'Your Founder lifetime entitlement already includes all Pro features.');
      return;
    }

    if (premium && !(plan.id === 'PRO_YEARLY' && currentTier !== 'PRO_YEARLY')) {
      addToast('info', 'Already Pro', 'Your Pro subscription is already active.');
      return;
    }

    setBusyPlanId(plan.id);
    try {
      const order = await apiPaymentCreateOrder({ token, plan: plan.id });
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Unable to load Razorpay Checkout SDK.');
      }

      const rzp = new window.Razorpay({
        key: order.razorpayKey || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: order.currency,
        name: 'Resume PRO',
        description: order.planName || 'Pro Subscription',
        order_id: order.orderId,
        prefill: {
          name: user.name || '',
          email: user.email || '',
          contact: user.phone || '',
        },
        handler: async (response) => {
          try {
            const verify = await apiPaymentVerify({
              token,
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              plan: plan.id,
            });
            if (verify?.ok && verify?.user) {
              updateAuthUser(verify.user);
              addToast('success', 'Pro Activated', 'Your Resume PRO subscription is now active!');
              navigate('/builder');
            } else {
              addToast('error', 'Verification Pending', 'Payment received; refreshing subscription status shortly.');
            }
          } catch (err) {
            addToast('error', 'Verification Failed', err?.message || 'Payment verification failed.');
          } finally {
            setBusyPlanId('');
          }
        },
        modal: {
          ondismiss: () => setBusyPlanId(''),
        },
      });
      rzp.open();
    } catch (err) {
      addToast('error', 'Checkout Unavailable', err?.message || 'Unable to initiate payment.');
      setBusyPlanId('');
    }
  };

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-12">
        <div className="text-center space-y-3">
          <div className="font-mono text-xs text-primary-text">
            Plans &amp; Pricing ({catalog.currency})
          </div>
          <h1 className="font-display text-3xl min-[375px]:text-4xl sm:text-5xl font-normal tracking-tight text-foreground">
            Simple, transparent <em className="italic text-primary-text">plans</em>
          </h1>
          <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted">
            Start free with ATS-safe templates, or upgrade to Pro for unlimited cloud resumes, all 9 templates, and extended AI limits.
          </p>
        </div>

        <StaggerGrid stagger={0.055} className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
          {catalog.plans.map((plan) => {
            const isFree = plan.id === 'FREE';
            const isPopular = Boolean(plan.popular);
            const busy = busyPlanId === plan.id;
            const isAlreadyCovered =
              !isFree &&
              (founder ||
                (premium && (plan.id !== 'PRO_YEARLY' || currentTier === 'PRO_YEARLY')));
            const isYearlyUpgrade = !isFree && premium && !founder && plan.id === 'PRO_YEARLY' && currentTier !== 'PRO_YEARLY';

            return (
              <StaggerItem
                key={plan.id}
                className={`relative rounded-2xl border p-6 flex flex-col justify-between bg-card shadow-card ${
                  isPopular
                    ? 'border-t-4 border-t-primary border-primary/65 shadow-card-hover lg:-my-2 lg:py-8'
                    : 'border-border'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-medium text-foreground">{plan.name}</h2>
                    {isPopular && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-xs font-medium text-primary-text">
                        <Crown className="h-3 w-3" aria-hidden="true" />
                        Most Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-4xl font-semibold text-foreground tracking-tight tabular-nums">
                      {plan.amountMajor === 0 ? `${plan.symbol || catalog.symbol}0` : `${plan.symbol || catalog.symbol}${plan.amountMajor.toLocaleString('en-IN')}`}
                    </span>
                    <span className="text-xs text-muted">
                      {plan.billingCycle === 'forever' ? '/ forever' : plan.billingCycle === 'yearly' ? '/ year' : '/ month'}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-muted">{plan.description}</p>

                  <ul className="mt-6 space-y-2.5 pt-4 border-t border-border">
                    {(plan.features || []).map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-foreground/85">
                        <Check className="h-4 w-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleCheckout(plan)}
                  disabled={Boolean(busyPlanId) || isAlreadyCovered}
                  className={`mt-8 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer ${
                    isPopular
                      ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
                      : 'border border-border bg-surface text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {busy ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Processing...</>
                  ) : founder && !isFree ? (
                    'Included in Founder Lifetime'
                  ) : isAlreadyCovered ? (
                    'Active Plan'
                  ) : isYearlyUpgrade ? (
                    <>Upgrade to Yearly <ArrowRight className="h-4 w-4" /></>
                  ) : isFree ? (
                    <>{user ? 'Open Workspace' : 'Start Free'} <ArrowRight className="h-4 w-4" /></>
                  ) : (
                    <>Upgrade with Razorpay <ArrowRight className="h-4 w-4" /></>
                  )}
                </button>
              </StaggerItem>
            );
          })}
        </StaggerGrid>

        {/* Expandable Plan Comparison Disclosure */}
        <div className="border-t border-b border-border py-2">
          <button
            type="button"
            aria-expanded={showComparison}
            onClick={() => setShowComparison((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-4 py-3 text-left cursor-pointer"
          >
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-primary-text">
                Feature Matrix
              </span>
              <p className="text-sm font-medium text-foreground">
                Compare Starter vs Pro capabilities item by item
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-muted transition-transform duration-200 shrink-0 ${
                showComparison ? 'rotate-180 text-primary-text' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {canAnimate ? (
            <AnimatePresence initial={false}>
              {showComparison && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                  className="overflow-hidden"
                >
                  {comparisonMatrix}
                </motion.div>
              )}
            </AnimatePresence>
          ) : (
            showComparison && comparisonMatrix
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-primary-text shrink-0" aria-hidden="true" />
            <span>Payments are processed securely via Razorpay (UPI, Cards, Netbanking).</span>
          </div>
          <Link to="/contact" className="text-primary-text font-medium hover:underline">
            Need help with billing? Contact support
          </Link>
        </div>
      </div>
    </div>
  );
}
