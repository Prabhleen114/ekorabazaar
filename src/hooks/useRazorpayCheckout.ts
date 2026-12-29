import { useState, useCallback, useRef } from "react";

export interface CheckoutOptions {
  apiCreateRoute: string;
  apiVerifyRoute: string;
  createPayload: Record<string, any>;
  onSuccess?: (data: any) => void;
  onError?: (error: string) => void;
  name?: string;
  description?: string;
  enableRedirectCallback?: boolean;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

let scriptPromise: Promise<boolean> | null = null;

const preloadRazorpayScript = (): Promise<boolean> => {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }
  if ((window as any).Razorpay) {
    return Promise.resolve(true);
  }
  if (scriptPromise) {
    return scriptPromise;
  }
  scriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
};

async function safeParseJsonResponse(res: Response): Promise<Record<string, any>> {
  const text = await res.text().catch(() => "");
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function formatSafeErrorMessage(
  status: number,
  data: Record<string, any>,
  fallback: string
): string {
  const refSuffix =
    typeof data.requestId === "string" && data.requestId.trim()
      ? ` (Ref: ${data.requestId.trim().slice(0, 12)})`
      : "";
  if (typeof data.error === "string" && data.error.trim()) {
    if (status === 403 && data.error.trim().toLowerCase() === "forbidden") {
      return `Unable to authorize checkout for this session. Please refresh or sign in again.${refSuffix}`;
    }
    return `${data.error.trim()}${refSuffix}`;
  }
  if (status === 403) {
    return `Unable to authorize checkout for this session. Please refresh or sign in again.${refSuffix}`;
  }
  if (status >= 500) {
    return `${fallback}${refSuffix}`;
  }
  return fallback;
}

export function useRazorpayCheckout() {
  const [isProcessing, setIsProcessing] = useState(false);
  const inFlightRef = useRef(false);

  // Eagerly preload the script when the hook is used (e.g. on mount of the checkout/cart page)
  if (typeof window !== "undefined") {
    preloadRazorpayScript().catch(() => {});
  }

  const loadRazorpayScript = preloadRazorpayScript;

  const checkout = useCallback(async (options: CheckoutOptions) => {
    // Synchronous guard prevents double-click duplicate order creation before React re-renders
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;

    const releaseLock = () => {
      inFlightRef.current = false;
      setIsProcessing(false);
    };

    try {
      setIsProcessing(true);

      // Load SDK
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Failed to load Razorpay checkout. Please check your connection and try again.");
      }

      // Step 1: Create Order on server
      const resCreate = await fetch(options.apiCreateRoute, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options.createPayload),
      });

      const createData = await safeParseJsonResponse(resCreate);

      // Unauthenticated protected routes (e.g., seller onboarding fee) redirect to login
      if (resCreate.status === 401) {
        releaseLock();
        const returnUrl = encodeURIComponent(window.location.pathname);
        window.location.href = `/login?redirect=${returnUrl}`;
        return;
      }

      if (!resCreate.ok) {
        throw new Error(
          formatSafeErrorMessage(
            resCreate.status,
            createData,
            "Unable to initiate checkout. Please try again."
          )
        );
      }

      // Both /api/checkout/create-order and /api/seller/payment/create-order return razorpayOrderId
      const { razorpayOrderId, razorpayKeyId, orderId, paymentId, amount, currency } = createData;
      const rzpOrderId = razorpayOrderId || createData.id;

      if (!rzpOrderId || !Number.isFinite(Number(amount)) || Number(amount) < 100) {
        throw new Error("Payment order response was incomplete. Please try again.");
      }

      // Prefer the public Key ID returned by the server so Test/Live mode always matches the order
      const keyId =
        (typeof razorpayKeyId === "string" && razorpayKeyId.trim()) ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
        "";
      if (!keyId) {
        throw new Error("Payment gateway configuration is temporarily unavailable.");
      }

      // Step 2: Open Razorpay Modal
      const rzpOptions = {
        key: keyId,
        amount: Number(amount),
        currency: currency || "INR",
        name: options.name || "Ekora Bazaar",
        description: options.description || "Checkout Payment",
        order_id: rzpOrderId,
        prefill: {
          name: options.prefill?.name || createData.customer?.name || "",
          email: options.prefill?.email || createData.customer?.email || "",
          contact: options.prefill?.contact || createData.customer?.phone || "",
        },
        ...(options.enableRedirectCallback !== false
          ? {
              callback_url: `${window.location.origin}/api/checkout/callback`,
              redirect: true,
            }
          : {}),
        handler: async function (response: any) {
          try {
            const resVerify = await fetch(options.apiVerifyRoute, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
                orderId,
                paymentId,
              }),
            });

            const verifyData = await safeParseJsonResponse(resVerify);

            if (!resVerify.ok) {
              throw new Error(
                formatSafeErrorMessage(
                  resVerify.status,
                  verifyData,
                  "Payment verification failed. Please check your order history."
                )
              );
            }

            releaseLock();
            if (options.onSuccess) {
              options.onSuccess(verifyData);
            }
          } catch (err: any) {
            console.error("[CHECKOUT] Payment verification error:", err?.message || err);

            let errorMsg = err?.message || "Payment verification failed due to a network error.";
            if (errorMsg === "Failed to fetch") {
              errorMsg =
                "Network error or request blocked by an extension. Your payment is safe and will be synced shortly. Please check your order history.";
            }

            releaseLock();
            if (options.onError) {
              options.onError(errorMsg);
            }
          }
        },
        modal: {
          ondismiss: function () {
            releaseLock();
            if (options.onError) {
              options.onError("Payment was cancelled. You can safely try again.");
            }
          },
        },
        theme: {
          color: "#252525",
          backdrop_color: "#F8F6F2",
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: "Pay via UPI",
                instruments: [{ method: "upi" }],
              },
              other: {
                name: "Other Payment Modes",
                instruments: [{ method: "card" }, { method: "netbanking" }, { method: "wallet" }],
              },
            },
            sequence: ["block.upi", "block.other"],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
      };

      const rzp = new (window as any).Razorpay(rzpOptions);
      rzp.on("payment.failed", function (response: any) {
        releaseLock();
        if (options.onError) {
          options.onError(
            response?.error?.description || "Payment failed. Please try another payment method."
          );
        }
      });

      rzp.open();
    } catch (error: any) {
      console.error("[CHECKOUT] Initiation error:", error?.message || error);
      releaseLock();
      if (options.onError) {
        options.onError(error?.message || "Unable to initiate checkout. Please try again.");
      }
    }
  }, []);

  return { checkout, isProcessing };
}
