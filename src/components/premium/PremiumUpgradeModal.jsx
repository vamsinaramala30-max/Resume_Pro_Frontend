import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Check, Loader2 } from 'lucide-react';
import { apiGetPlans, apiPaymentCreateOrder, apiPaymentVerify } from '../../lib/apiPayment.js';
import { useAuth, updateAuthUser } from '../../lib/authStore.js';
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

  useEffect(() => {
    if (!open) return;
    apiGetPlans()
      .then((res) => {
        if (Array.isArray(res?.plans)) {
          setPlans(res.plans.filter((p) => p.id !== 'FREE'));
        }
      })
      .catch(() => {});
  }, [open]);

  const startCheckout = async () => {
    if (!token || !user) {
      addToast('error', 'Login required', 'Please sign in to upgrade your plan.');
      return;
    }
    setBusy(true);
    try {
      const order = await apiPaymentCreateOrder({ token, plan: selectedId });
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) throw new Error('Razorpay checkout failed to load.');

      const rzp = new window.Razorpay({
        key: order.razorpayKey || import.meta.env.VITE_RAZORPAY_KEY_ID,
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
            if (verify?.ok) {
              updateAuthUser(
                verify.user || { ...user, plan: 'PRO', subscriptionStatus: 'active', isPremium: true }
              );
              addToast('success', 'Premium activated', 'Your Pro subscription is now active!');
              onClose?.();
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
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            className="relative w-full max-w-2xl rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-5"
            initial={{ y: 16, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 16, scale: 0.98 }}
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <Crown className="w-6 h-6 text-primary" />
                <div>
                  <h2 className="text-xl font-black text-foreground">Upgrade to Resume PRO</h2>
                  <p className="text-xs text-muted">Unlock all templates, unlimited resumes &amp; 150 AI calls/day.</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="text-muted hover:text-foreground px-2 py-1" aria-label="Close">✕</button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {plans.map((p) => {
                const active = selectedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active ? 'border-primary bg-primary/10' : 'border-border bg-surface-elevated'
                    }`}
                  >
                    <div className="font-bold text-foreground">{p.name}</div>
                    <div className="text-2xl font-black text-primary mt-1">
                      {p.symbol}{p.amountMajor?.toLocaleString('en-IN')}
                      <span className="text-xs text-muted font-normal">/{p.billingCycle === 'yearly' ? 'year' : 'month'}</span>
                    </div>
                    <ul className="mt-3 space-y-1 text-xs text-muted">
                      {(p.features || []).slice(0, 3).map((f) => (
                        <li key={f} className="flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-primary" /> {f}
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
              disabled={busy}
              className="w-full rounded-xl bg-primary text-primary-foreground font-bold py-3 text-sm hover:brightness-110 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</> : 'Continue to Razorpay Checkout'}
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
