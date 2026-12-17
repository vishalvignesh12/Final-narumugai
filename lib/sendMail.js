import nodemailer from 'nodemailer'

const REQUIRED = ['NODEMAILER_HOST', 'NODEMAILER_PORT', 'NODEMAILER_EMAIL', 'NODEMAILER_PASSWORD']

export const sendMail = async (subject, receiver, body) => {
    const missing = REQUIRED.filter(name => !process.env[name]?.trim())
    if (missing.length) {
        console.error(`Email delivery is not configured. Missing: ${missing.join(', ')}`)
        return { success: false, message: 'Email delivery is not configured.' }
    }

    const port = Number(process.env.NODEMAILER_PORT)
    const transporter = nodemailer.createTransport({
        host: process.env.NODEMAILER_HOST.trim(),
        port,
        // Port 465 is implicit TLS; anything else (587/25) upgrades with STARTTLS. Wrong pairing makes sends hang or fail.
        secure: process.env.NODEMAILER_SECURE ? process.env.NODEMAILER_SECURE === 'true' : port === 465,
        auth: {
            user: process.env.NODEMAILER_EMAIL.trim(),
            pass: process.env.NODEMAILER_PASSWORD.trim(), // Gmail app passwords are often pasted with spaces/newlines
        },
        // Fail fast instead of hanging until the serverless function times out.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
    })

    // Providers like Brevo/SendGrid/Mailgun use an SMTP login that is not a verified sender; they accept then drop the mail.
    const from = process.env.NODEMAILER_FROM?.trim() || process.env.NODEMAILER_EMAIL.trim()

    try {
        const info = await transporter.sendMail({ from: `"Narumugai" <${from}>`, to: receiver, subject, html: body })
        if (info.rejected?.length) {
            console.error('Email rejected by SMTP server:', { subject, rejected: info.rejected, response: info.response })
            return { success: false, message: 'The email address was rejected by the mail server.' }
        }
        console.log('Email sent:', { subject, messageId: info.messageId, response: info.response })
        return { success: true }
    } catch (error) {
        console.error('Email sending error:', error.message, {
            code: error.code,
            host: process.env.NODEMAILER_HOST,
            port,
            secure: process.env.NODEMAILER_SECURE,
            from,
        })
        return { success: false, message: error.message }
    }
}
