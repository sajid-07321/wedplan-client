import { betterAuth } from "better-auth"
import { getOAuthState } from "better-auth/api"
import { MongoClient } from "mongodb"
import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { admin } from "better-auth/plugins"

const client = new MongoClient(process.env.MONGODB_URL as string)
const db = client.db("wedplan")
const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

// The profile routes write to the same `user` document better-auth reads from
// (better-auth's own /update-user endpoint refuses `email`), so they share
// this handle instead of opening a second connection pool.
export { db as mongoDb }

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,

  //...

  emailAndPassword: {
    enabled: true,
  },

  user: {
    additionalFields: {
      accountType: {
        type: ["customer", "vendor"],
        required: true,
        // Required fields need a default so sign-ups that don't send the
        // field (e.g. Google OAuth) don't fail with MISSING_FIELD.
        defaultValue: "customer",
        input: true,
      },
      businessName: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },

  databaseHooks: {
    user: {
      create: {
        async before(user) {
          const oauthState = await getOAuthState<{
            accountType?: unknown
            businessName?: unknown
          }>()
          const accountType = oauthState?.accountType

          if (
            !oauthState ||
            (accountType !== "customer" && accountType !== "vendor")
          )
            return

          const businessName =
            typeof oauthState.businessName === "string"
              ? oauthState.businessName.trim()
              : ""

          return {
            data: {
              ...user,
              accountType,
              ...(accountType === "vendor" && businessName
                ? { businessName }
                : {}),
            },
          }
        },
      },
    },
  },

  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {},

  plugins: [admin()],

  database: mongodbAdapter(db, {
    client,
  }),
})
