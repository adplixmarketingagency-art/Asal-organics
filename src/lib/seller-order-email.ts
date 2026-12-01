import "server-only";

type PaidOrderSummary = { id: string; receipt: string; amountPaise: number };

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

export function sellerOrderEmail(order: PaidOrderSummary) {
  const receipt = escapeHtml(order.receipt);
  const orderUrl = escapeHtml(`https://asaliyarkaiangadi.in/admin/orders?order=${encodeURIComponent(order.id)}`);
  const amount = new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: order.amountPaise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(order.amountPaise / 100);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>New paid order — Asal Iyarkai Angadi</title>
</head>
<body style="margin:0;padding:0;background-color:#f2f1eb;color:#153e35;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;line-height:1px;color:#f2f1eb;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">
    Payment received for order ${receipt}. Open your dashboard to view the order.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;background-color:#f2f1eb;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;background-color:#fffdf8;">
          <tr>
            <td style="padding:0;background-color:#153e35;">
              <img src="https://asaliyarkaiangadi.in/images/asal-social.png"
                alt="Asal Iyarkai Angadi — Oils &amp; traditional foods"
                width="600" height="315"
                style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#fffdf8;font-size:18px;line-height:1.5;">
            </td>
          </tr>
          <tr>
            <td style="padding:32px 24px 24px;">
              <p style="margin:0 0 10px;font-size:12px;line-height:1.5;letter-spacing:1.6px;font-weight:bold;color:#80612c;">NEW ORDER ALERT</p>
              <h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.2;font-weight:normal;color:#153e35;">New paid order</h1>
              <p style="margin:0;font-size:16px;line-height:1.7;color:#40564e;">A verified payment has been received for an Asal Iyarkai Angadi order. Review the order in your dashboard to prepare it for fulfilment.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 24px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse;background-color:#f0f2e9;">
                <tr>
                  <td style="padding:16px 18px;font-size:14px;line-height:1.8;overflow-wrap:anywhere;word-break:break-word;">
                    <strong>Order number</strong><br>${receipt}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 24px 28px;">
              <h2 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.4;font-weight:normal;">Payment summary</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;font-size:18px;line-height:1.6;">
                <tr>
                  <td style="padding:16px 12px 8px 0;border-top:2px solid #a47b31;"><strong>Total paid</strong></td>
                  <td align="right" style="padding:16px 0 8px;border-top:2px solid #a47b31;"><strong>${amount}</strong></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 24px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                <tr>
                  <td align="center" bgcolor="#153e35" style="background-color:#153e35;">
                    <a href="${orderUrl}" style="display:inline-block;padding:15px 24px;border:1px solid #153e35;font-size:15px;line-height:1.5;font-weight:bold;color:#fffdf8;text-decoration:none;">View order &amp; fulfilment</a>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0;font-size:13px;line-height:1.7;color:#52645c;">Sign in to view the items, customer contact and delivery details.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 24px;border-top:1px solid #d8dccf;background-color:#f0f2e9;">
              <p style="margin:0 0 10px;font-size:13px;line-height:1.7;color:#52645c;">This is an owner notification, not a customer receipt. Customer and delivery details are kept in your secure order dashboard.</p>
              <p style="margin:0;font-size:13px;line-height:1.7;">
                <strong>Asal Iyarkai Angadi</strong><br>
                <a href="https://asaliyarkaiangadi.in" style="color:#153e35;text-decoration:underline;">asaliyarkaiangadi.in</a>
              </p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}
