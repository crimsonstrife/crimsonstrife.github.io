import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .dev.vars.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	accountId: "dcf0d0dc31e521427f5be2e3b8dd6a00",
	worker: {
		name: "patrick-barnhardt-contact",
		compatibilityDate: "2026-09-01",
		compatibilityFlags: [
			"nodejs_compat",
		],
		entrypoint: "src/index.ts",
		workersDev: false,
		previewUrls: false,
		observability: {
			enabled: true,
			logs: {
				enabled: true,
				headSamplingRate: 1,
			},
			traces: {
				enabled: true,
				headSamplingRate: 0.1,
			},
		},
		domains: [
			"contact.patrickbarnhardt.info",
		],
		env: {
			CONTACT_RECIPIENT: bindings.text("contact@patrickbarnhardt.info"),
			CONTACT_SENDER: bindings.text("website@form-mail.patrickbarnhardt.info"),
			ALLOWED_ORIGINS: bindings.text("https://patrickbarnhardt.info,https://www.patrickbarnhardt.info"),
			ALLOWED_HOSTNAMES: bindings.text("patrickbarnhardt.info,www.patrickbarnhardt.info"),
			TURNSTILE_ACTION: bindings.text("portfolio-contact"),
			SUCCESS_URL: bindings.text("https://patrickbarnhardt.info/contact/thanks/"),
			CONTACT_URL: bindings.text("https://patrickbarnhardt.info/#contact"),
			TURNSTILE_SECRET_KEY: bindings.secret(),
			EMAIL: bindings.sendEmail({
				destinationAddress: "contact@patrickbarnhardt.info",
				allowedSenderAddresses: [
					"website@form-mail.patrickbarnhardt.info",
				],
			}),
		},
	},
});
