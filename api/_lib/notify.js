/**
 * Optional non-blocking notifications when a new enquiry arrives.
 * Activates automatically if DISCORD_WEBHOOK_URL or RESEND_API_KEY is set.
 */
async function notifyNewEnquiry(enquiry) {
  const tasks = [];

  if (process.env.DISCORD_WEBHOOK_URL) {
    tasks.push(
      fetch(process.env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "404 STUDIOZ Desk",
          embeds: [
            {
              title: `New Enquiry: ${enquiry.refId} — ${enquiry.service}`,
              color: 0xe0231c,
              fields: [
                { name: "Client", value: enquiry.name, inline: true },
                { name: "Email", value: enquiry.email, inline: true },
                { name: "Phone / WA", value: enquiry.phone, inline: true },
                { name: "Budget", value: enquiry.customBudget || enquiry.budget || "Not sure yet", inline: true },
                { name: "Deadline", value: enquiry.deadline || "Flexible", inline: true },
                ...(enquiry.litIdea ? [{ name: "Lit Idea", value: enquiry.litIdea, inline: true }] : []),
                { name: "Description", value: enquiry.desc.slice(0, 1000) },
              ],
              timestamp: new Date().toISOString(),
            },
          ],
        }),
      }).catch(() => {})
    );
  }

  if (process.env.RESEND_API_KEY) {
    const toEmail = process.env.NOTIFY_EMAIL || "404studiozofficial@gmail.com";
    tasks.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "404 STUDIOZ <onboarding@resend.dev>",
          to: [toEmail],
          reply_to: enquiry.email,
          subject: `[${enquiry.refId}] New ${enquiry.service} enquiry from ${enquiry.name}`,
          text: [
            `Reference: ${enquiry.refId}`,
            `Name: ${enquiry.name}`,
            `Email: ${enquiry.email}`,
            `Phone / WhatsApp: ${enquiry.phone}`,
            `Service: ${enquiry.service}`,
            `Budget: ${enquiry.budget}${enquiry.customBudget ? " (" + enquiry.customBudget + ")" : ""}`,
            `Deadline: ${enquiry.deadline || "Not specified"}`,
            `References: ${enquiry.refs || "None"}`,
            enquiry.litIdea ? `Lit Lake Idea: ${enquiry.litIdea}` : "",
            "",
            "Description:",
            enquiry.desc,
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      }).catch(() => {})
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

module.exports = { notifyNewEnquiry };
