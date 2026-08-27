import { router, Redirect, useLocalSearchParams } from "expo-router";
import { useAuth } from "../ctx/authcontext";
// @ts-ignore
import { encode } from "base-64";
import * as SecureStore from "expo-secure-store";
import React, { useState, useEffect, useRef } from "react";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { auth } from "../services/firebase";
import { OAuthProvider, signInWithCredential } from "firebase/auth";
import { FontAwesome5 } from "@expo/vector-icons";
import { useTheme } from "../hooks/use-theme";

WebBrowser.maybeCompleteAuthSession();
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LoginScreen() {
  const colors = useTheme();
  const [domain, setDomain] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const { session, signIn } = useAuth();
  
  // Track if we've already exchanged a code to prevent double-firing
  const exchangedCodeRef = useRef<string | null>(null);
  
  // Catch deep link query parameters from our Firebase HTML Proxy
  const params = useLocalSearchParams();

  // Atlassian Auth Setup
  const atlassianDiscovery = {
    authorizationEndpoint: "https://auth.atlassian.com/authorize",
    tokenEndpoint: "https://auth.atlassian.com/oauth/token",
  };

  const [atlassianRequest, atlassianResponse, atlassianPromptAsync] = AuthSession.useAuthRequest(
    {
      clientId: process.env.EXPO_PUBLIC_ATLASSIAN_CLIENT_ID || "",
      scopes: ["read:jira-work", "write:jira-work", "read:jira-user"],
      // TODO: Replace <YOUR_PROJECT_ID> after deploying Firebase Hosting
      redirectUri: "https://jiravoicetaskapp.web.app",
      extraParams: {
        audience: "api.atlassian.com",
        prompt: "consent",
      },
    },
    atlassianDiscovery
  );

  console.log("EXACT ATLASSIAN REDIRECT URI: ", atlassianRequest?.redirectUri);

  // Use the deep link params or the AuthSession response
  useEffect(() => {
    const stateParam = Array.isArray(params.state) ? params.state[0] : params.state;
    const codeParam = Array.isArray(params.code) ? params.code[0] : params.code;

    const isAtlassianReturn = stateParam && atlassianRequest?.state && stateParam === atlassianRequest.state;
    const code = (atlassianResponse?.type === "success" ? atlassianResponse.params.code : null) || (isAtlassianReturn ? codeParam : null);

    if (code && exchangedCodeRef.current !== code) {
      exchangedCodeRef.current = code; // Mark this code as processing
      // Dismiss the browser if it stayed open because of the mismatched redirect URL
      WebBrowser.dismissBrowser();
      
      const exchangeToken = async () => {
        try {
          const tokenResponse = await fetch("https://auth.atlassian.com/oauth/token", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              grant_type: "authorization_code",
              client_id: process.env.EXPO_PUBLIC_ATLASSIAN_CLIENT_ID,
              client_secret: process.env.EXPO_PUBLIC_ATLASSIAN_CLIENT_SECRET,
              code: code,
              redirect_uri: "https://jiravoicetaskapp.web.app",
              code_verifier: atlassianRequest?.codeVerifier || "",
            }),
          });

          if (!tokenResponse.ok) {
            const errText = await tokenResponse.text();
            throw new Error(`Token exchange failed (${tokenResponse.status}): ${errText}`);
          }

          const tokenResult = await tokenResponse.json();

          if (tokenResult.access_token) {
            // Fetch accessible resources to get cloudId
            const res = await fetch("https://api.atlassian.com/oauth/token/accessible-resources", {
              headers: { Authorization: `Bearer ${tokenResult.access_token}` },
            });
            const resources = await res.json();

            if (resources && resources.length > 0) {
              const cloudId = resources[0].id;
              const domain = resources[0].url;

              Alert.alert("Atlassian Login", "Successfully authenticated with Atlassian!");

              await signIn({
                authType: 'oauth',
                accessToken: tokenResult.access_token,
                cloudId: cloudId,
                domain: domain,
              });
            } else {
              Alert.alert("Error", "No Atlassian resources found for this user.");
            }
          }
        } catch (error: any) {
          console.error("Token Exchange Error:", error);
          const errorMsg = error?.message || JSON.stringify(error);
          Alert.alert("Auth Error Details", errorMsg);
        }
      };

      if (atlassianRequest?.codeVerifier) {
        exchangeToken();
      } else {
        console.warn("Waiting for atlassianRequest to populate codeVerifier...");
      }
    }
  }, [atlassianResponse, atlassianRequest, params.code, params.state]);

  if (session) {
    return <Redirect href="/(app)/home" />;
  }

  const handleConnect = async () => {
    if (!domain || !email || !token) {
      Alert.alert("Error", "Fields cannot be empty.");
      return;
    }

    const authHeader = "Basic " + encode(`${email.trim()}:${token.trim()}`);
    let cleanDomain = domain.trim().replace(/\/$/, "");

    // Strip http:// or https:// if the user included it
    if (cleanDomain.startsWith("http://")) {
      cleanDomain = cleanDomain.replace("http://", "");
    } else if (cleanDomain.startsWith("https://")) {
      cleanDomain = cleanDomain.replace("https://", "");
    }

    try {
      const response = await fetch(`https://${cleanDomain}/rest/api/3/myself`, {
        method: "GET",
        headers: {
          Authorization: authHeader,
          Accept: "application/json",
        },
      });

      if (response.ok) {
        await SecureStore.setItemAsync(
          "jira_session",
          JSON.stringify({
            authType: 'basic',
            domain: cleanDomain,
            email: email.trim(),
            apiToken: token.trim(),
          })
        );
        await signIn({
          authType: 'basic',
          domain: cleanDomain,
          email: email.trim(),
          apiToken: token.trim(),
        });
      } else {
        Alert.alert("Authentication Failed", "Invalid credentials or domain.");
      }
    } catch (error) {
      Alert.alert(
        "Network Error",
        "Could not connect to Jira. Check your internet and domain name."
      );
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerContainer}>
        <View style={[styles.logoPlaceholder, { backgroundColor: colors.primary }]}>
          <Image
            source={require("../../assets/images/icon.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Connect your Jira Account</Text>
      </View>

      <View style={styles.formContainer}>
        <Text style={[styles.label, { color: colors.primary }]}>Jira Domain</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
          placeholder="your-domain.atlassian.net"
          placeholderTextColor={colors.placeholder}
          value={domain}
          onChangeText={setDomain}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={[styles.label, { color: colors.primary }]}>Email</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
          placeholder="you@example.com"
          placeholderTextColor={colors.placeholder}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={[styles.label, { color: colors.primary }]}>API Token</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
          placeholder="*******************"
          placeholderTextColor={colors.placeholder}
          value={token}
          onChangeText={setToken}
          secureTextEntry={true}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={handleConnect}>
        <Text style={styles.buttonText}>Connect</Text>
      </TouchableOpacity>

      <View style={styles.dividerContainer}>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Text style={[styles.dividerText, { color: colors.textSecondary }]}>OR</Text>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
      </View>

      <TouchableOpacity
        style={styles.atlassianLink}
        onPress={() => atlassianPromptAsync()}
        disabled={!atlassianRequest}
      >
        <FontAwesome5 name="atlassian" size={16} color={colors.primary} style={{ marginRight: 6 }} />
        <Text style={[styles.atlassianLinkText, { color: colors.primary }]}>Login with Atlassian</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
  },
  formContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    marginBottom: 6,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 15,
  },
  button: {
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 10,
    fontWeight: "600",
  },
  atlassianLink: {
    paddingVertical: 12,
    marginBottom: 12,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  atlassianLinkText: {
    fontSize: 16,
    fontWeight: "600",
  },
  logo: {
    width: 100,
    height: 100,
  },
});

