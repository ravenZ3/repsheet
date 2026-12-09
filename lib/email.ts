import nodemailer from "nodemailer"

// Outgoing mail goes over SMTP, configured with two variables:
//   EMAIL_SERVER  smtp://user:password@host:port   (smtps:// for port 465)
//   EMAIL_FROM    Repsheet <address@example.com>
// A Gmail address with an app password works without owning a domain
// (smtps://you%40gmail.com:APP_PASSWORD@smtp.gmail.com:465); so does Resend
// (smtps://resend:API_KEY@smtp.resend.com:465) once a domain is verified there.

export function emailConfigured(): boolean {
	return Boolean(process.env.EMAIL_SERVER && process.env.EMAIL_FROM)
}

export async function sendEmail(message: { to: string; subject: string; text: string; html: string }): Promise<void> {
	if (!emailConfigured()) {
		if (process.env.NODE_ENV !== "production") {
			// Local development: print the message instead of failing.
			console.log(`[email] To: ${message.to}\n[email] Subject: ${message.subject}\n${message.text}`)
			return
		}
		throw new Error("Email is not configured (EMAIL_SERVER, EMAIL_FROM)")
	}
	const transport = nodemailer.createTransport(process.env.EMAIL_SERVER)
	await transport.sendMail({ from: process.env.EMAIL_FROM, ...message })
}
