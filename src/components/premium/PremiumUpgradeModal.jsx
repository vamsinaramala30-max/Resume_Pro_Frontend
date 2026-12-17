import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Check, Loader2, X } from 'lucide-react';
import { apiGetPlans, apiPaymentCreateOrder, apiPaymentVerify } from '../../lib/apiPayment.js';
import { useAuth, updateAuthUser } from '../../lib/authStore.js';
import { isFounderUser } from '../../lib/premium.js';
import { useToasts } from '../../lib/toastStore.js';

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

export default function PremiumUpgradeModal({ open, onClose }) {
  const { user, token } = useAuth();
  const { addToast } = useToasts();
  const [plans, setPlans] = useState([]);
  const [selectedId, setSelectedId] = useState('PRO_MONTHLY');
  const [busy, setBusy] = useState(false);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    if (!open) return;
    setCatalogError('');
    apiGetPlans()
      .then((res) => {
        if (Array.isArray(res?.plans)) {
          setPlans(res.plans.filter((p) => p.purchasable));
          setPaymentsEnabled(Boolean(res.paymentsEnabled));
        }
      })
      .catch(() => {
        setPaymentsEnabled(false);
        setCatalogError('Pricing is temporarily unavailable. No payment can be started right now.');
      });
  }, [open]);

  const startCheckout = async () => {
    if (!paymentsEnabled) {
      addToast('info', 'Checkout unavailable', 'Premium checkout is currently disabled.');
      return;
    }
    if (!token || !user) {
      addToast('error', 'Login required', 'Please sign in to upgrade your plan.');
      return;
    }
    if (isFounderUser(user)) {
      addToast('info', 'Founder Lifetime Active', 'Your Founder lifetime plan already includes all Pro features.');
      return;
    }
    setBusy(true);
    try {
      const order = await apiPaymentCreateOrder({ token, plan: selectedId });
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) throw new Error('Razorpay checkout failed to load.');
      if (!order.razorpayKey) throw new Error('The server did not provide a checkout key.');

      const rzp = new window.Razorpay({
        key: order.razorpayKey,
        amount: order.amount,
        currency: order.currency,
        name: 'Resume PRO',
        description: order.planName || 'Pro Upgrade',
        order_id: order.orderId,
        prefill: { name: user.name || '', email: user.email || '' },
        handler: async (response) => {
          try {
            const verify = await apiPaymentVerify({
              token,
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              plan: selectedId,
            });
            if (verify?.ok && verify?.user) {
              updateAuthUser(verify.user);
              addToast('success', 'Premium activated', 'Your Pro subscription is now active!');
              onClose?.();
            } else {
              addToast('error', 'Verification pending', 'Payment verification did not return updated account state.');
            }
          } catch (e) {
            addToast('error', 'Verification failed', e?.message || 'Payment verification failed');
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (e) {
      addToast('error', 'Payment failed', e?.message || 'Please try again');
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[3000] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
        >
          <div className="absolute inset-0 bg-black/50" onClick={onClose} />
          <motion.div
            className="relative w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-card-hover space-y-5"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <Crown className="w-5 h-5 text-primary-text" strokeWidth={1.5} />
                <div>
                  <h2 className="text-lg font-medium text-foreground">Upgrade to Premium</h2>
                  <p className="text-xs text-muted">Access all templates, unlimited resumes, and 150 AI requests per day</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-elevated transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {catalogError ? <p className="text-sm text-amber-700 dark:text-amber-300">{catalogError}</p> : null}
            {!paymentsEnabled && !catalogError ? (
              <p className="text-sm text-muted">Checkout is disabled. Your selection will not start a charge.</p>
            ) : null}

            <div className="grid sm:grid-cols-2 gap-4">
              {plans.map((p) => {
                const active = selectedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      active ? 'border-primary bg-primary/10' : 'border-border bg-surface-elevated hover:bg-surface-hover'
                    }`}
                  >
                    <div className="font-medium text-foreground">{p.name}</div>
                    <div className="text-2xl font-medium tabular-nums text-foreground mt-1">
                      {p.symbol}{p.amountMajor?.toLocaleString('en-IN')}
                      <span className="text-xs text-muted font-normal">
                        {p.billingCycle === 'yearly' ? '/365 days' : '/30 days'}
                      </span>
                    </div>
                    <ul className="mt-3 space-y-1.5 text-xs text-muted">
                      {(p.features || []).slice(0, 3).map((f) => (
                        <li key={f} className="flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-primary-text" strokeWidth={1.5} /> {f}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={startCheckout}
              disabled={busy || !paymentsEnabled || plans.length === 0}
              className="w-full rounded-lg bg-primary text-primary-foreground font-medium py-2.5 text-sm hover:bg-primary-hover transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing</> : paymentsEnabled ? 'Continue to Razorpay Checkout' : 'Checkout unavailable'}
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
