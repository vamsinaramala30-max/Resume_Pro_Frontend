import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSeo } from '../lib/seo.js';
import { motion } from 'framer-motion';
import { Check, Sparkles, Crown, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { apiGetPlans, apiPaymentCreateOrder, apiPaymentVerify } from '../lib/apiPayment.js';
import { useAuth, updateAuthUser } from '../lib/authStore.js';
import { useToasts } from '../lib/toastStore.js';
import { isPremiumUser } from '../lib/premium.js';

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
    canonicalUrl: window.location?.href,
  });

  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { addToast } = useToasts();

  const [catalog, setCatalog] = useState(FALLBACK_CATALOG);
  const [busyPlanId, setBusyPlanId] = useState('');
  const premium = isPremiumUser(user);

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

    if (premium) {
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
            if (verify?.ok) {
              updateAuthUser(
                verify.user || { ...user, plan: 'PRO', subscriptionStatus: 'active', isPremium: true }
              );
              addToast('success', 'Pro Activated', 'Your Resume PRO subscription is now active!');
              navigate('/builder');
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
          <div className="inline-flex items-center gap-2 rounded-full bg-surface-elevated border border-border px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-primary-text font-bold">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Pricing ({catalog.currency})
          </div>
          <h1 className="text-3xl min-[375px]:text-4xl sm:text-5xl font-black tracking-tight text-foreground">
            Simple, transparent <span className="text-primary-text">plans</span>
          </h1>
          <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted">
            Start free with ATS-safe templates, or upgrade to Pro for unlimited cloud resumes, all 9 templates, and extended AI limits.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {catalog.plans.map((plan, idx) => {
            const isFree = plan.id === 'FREE';
            const isPopular = Boolean(plan.popular);
            const busy = busyPlanId === plan.id;

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className={`relative rounded-3xl border p-6 flex flex-col justify-between bg-card shadow-card ${
                  isPopular ? 'border-primary/50 ring-1 ring-primary/25' : 'border-border'
                }`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1 text-xs font-bold text-primary-foreground shadow">
                    <Crown className="h-3.5 w-3.5" /> Most Popular
                  </div>
                )}

                <div>
                  <h2 className="text-xl font-black text-foreground mt-2">{plan.name}</h2>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-black text-foreground">
                      {plan.amountMajor === 0 ? `${plan.symbol || catalog.symbol}0` : `${plan.symbol || catalog.symbol}${plan.amountMajor.toLocaleString('en-IN')}`}
                    </span>
                    <span className="text-xs text-muted">
                      {plan.billingCycle === 'forever' ? '/ forever' : plan.billingCycle === 'yearly' ? '/ year' : '/ month'}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-muted">{plan.description}</p>

                  <ul className="mt-6 space-y-2.5">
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
                  disabled={Boolean(busyPlanId) || (!isFree && premium)}
                  className={`mt-8 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold transition disabled:opacity-60 ${
                    isPopular
                      ? 'bg-primary text-primary-foreground hover:brightness-110'
                      : 'border border-border bg-surface-elevated text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {busy ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Processing...</>
                  ) : !isFree && premium ? (
                    'Active Plan'
                  ) : isFree ? (
                    <>{user ? 'Open Workspace' : 'Start Free'} <ArrowRight className="h-4 w-4" /></>
                  ) : (
                    <>Upgrade with Razorpay <ArrowRight className="h-4 w-4" /></>
                  )}
                </button>
              </motion.div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-primary-text shrink-0" aria-hidden="true" />
            <span>Payments are processed securely via Razorpay (UPI, Cards, Netbanking).</span>
          </div>
          <Link to="/contact" className="text-primary-text font-bold hover:underline">
            Need help with billing? Contact support
          </Link>
        </div>
      </div>
    </div>
  );
}
