import { router, Redirect } from "expo-router";
import { useAuth } from "../ctx/authcontext";
// @ts-ignore
import { encode } from "base-64";
import * as SecureStore from "expo-secure-store";
import React, { useState, useEffect } from "react";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { auth } from "../services/firebase";
import { OAuthProvider, signInWithCredential } from "firebase/auth";
import { FontAwesome5 } from "@expo/vector-icons";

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
  const [domain, setDomain] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const { session, signIn } = useAuth();

  // LinkedIn Auth Setup
  const discovery = {
    authorizationEndpoint: "https://www.linkedin.com/oauth/v2/authorization",
    tokenEndpoint: "https://www.linkedin.com/oauth/v2/accessToken",
  };

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: "86fwiunjn9v4k3", // TODO: Replace with your LinkedIn Client ID
      scopes: ["openid", "profile", "email"],
      redirectUri: AuthSession.makeRedirectUri({
        scheme: "jiravoicetaskapp" // make sure to define this in app.json
      }),
    },
    discovery
  );

  // Atlassian Auth Setup
  const atlassianDiscovery = {
    authorizationEndpoint: "https://auth.atlassian.com/authorize",
    tokenEndpoint: "https://auth.atlassian.com/oauth/token",
  };

  const [atlassianRequest, atlassianResponse, atlassianPromptAsync] = AuthSession.useAuthRequest(
    {
      clientId: "zNnssvMzQrFWRHsNqdsjudQiyVj28kxS", // TODO: Replace with Atlassian Client ID
      scopes: ["read:jira-work", "write:jira-work", "read:jira-user"],
      redirectUri: AuthSession.makeRedirectUri({
        scheme: "jiravoicetaskapp",
        path: "login"
      }),
      extraParams: {
        audience: "api.atlassian.com",
        prompt: "consent",
      },
    },
    atlassianDiscovery
  );

  console.log("EXACT ATLASSIAN REDIRECT URI: ", atlassianRequest?.redirectUri);

  useEffect(() => {
    if (response?.type === "success") {
      const { code } = response.params;
      // In a full implementation, you would exchange this code for an access token
      // either via a Firebase Cloud Function or directly if using Implicit Flow.
      // Since Firebase supports OAuthProvider, you can also use it to sign in:
      // const provider = new OAuthProvider('linkedin.com');
      // const credential = provider.credential({ idToken: code });
      // signInWithCredential(auth, credential);
      Alert.alert("LinkedIn Login", "Successfully authenticated with LinkedIn!");
    }
  }, [response]);

  useEffect(() => {
    if (atlassianResponse?.type === "success") {
      const { code } = atlassianResponse.params;

      const exchangeToken = async () => {
        try {
          const tokenResponse = await fetch("https://auth.atlassian.com/oauth/token", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              grant_type: "authorization_code",
              client_id: "zNnssvMzQrFWRHsNqdsjudQiyVj28kxS",
              client_secret: process.env.EXPO_PUBLIC_ATLASSIAN_CLIENT_SECRET,
              code: code,
              redirect_uri: AuthSession.makeRedirectUri({ scheme: "jiravoicetaskapp", path: "login" }),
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
  }, [atlassianResponse, atlassianRequest]);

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
    <SafeAreaView style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={styles.logoPlaceholder}>
          <Image
            source={require("../../assets/images/splashscreen.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>Connect your Jira Account</Text>
      </View>

      <View style={styles.formContainer}>
        <Text style={styles.label}>Jira Domain</Text>
        <TextInput
          style={styles.input}
          placeholder="your-domain.atlassian.net"
          value={domain}
          onChangeText={setDomain}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>API Token</Text>
        <TextInput
          style={styles.input}
          placeholder="*******************"
          value={token}
          onChangeText={setToken}
          secureTextEntry={true}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <TouchableOpacity style={styles.button} onPress={handleConnect}>
        <Text style={styles.buttonText}>Connect</Text>
      </TouchableOpacity>

      <View style={styles.dividerContainer}>
        <View style={styles.divider} />
        <Text style={styles.dividerText}>OR</Text>
        <View style={styles.divider} />
      </View>

      <TouchableOpacity
        style={styles.atlassianButton}
        onPress={() => atlassianPromptAsync()}
        disabled={!atlassianRequest}
      >
        <FontAwesome5 name="atlassian" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
        <Text style={styles.atlassianButtonText}>Login with Atlassian</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkedInButton}
        onPress={() => promptAsync()}
        disabled={!request}
      >
        <FontAwesome5 name="linkedin" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
        <Text style={styles.linkedInButtonText}>Login with LinkedIn</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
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
    backgroundColor: "#0052CC",
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#172B4D",
  },
  formContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    color: "#0052CC",
    marginBottom: 6,
    fontWeight: "600",
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DFE1E6",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 15,
  },
  button: {
    backgroundColor: "#0052CC",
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
    backgroundColor: "#DFE1E6",
  },
  dividerText: {
    marginHorizontal: 10,
    color: "#7A869A",
    fontWeight: "600",
  },
  linkedInButton: {
    backgroundColor: "#0A66C2",
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  linkedInButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  atlassianButton: {
    backgroundColor: "#0052CC",
    borderRadius: 8,
    paddingVertical: 14,
    marginBottom: 12,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  atlassianButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  logo: {
    width: 100,
    height: 100,
  },
});

