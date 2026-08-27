import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { FontAwesome5 } from "@expo/vector-icons";
import { useAuth } from "../../ctx/authcontext";
import { useTaskStore } from "../../store/taskStore";
import { useTheme } from "../../hooks/use-theme";

export default function ProfileScreen() {
  const colors = useTheme();
  const { session, signOut } = useAuth();
  const { tasks: localTasks } = useTaskStore();
  
  const totalVoiceTasks = localTasks.length;
  const totalSynced = localTasks.filter(t => t.status === 'synced').length;
  
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
      </View>

      <View style={styles.content}>
        {/* User Info Card */}
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Image 
            source={{ uri: "https://ui-avatars.com/api/?name=User&background=0052CC&color=fff&size=128" }} 
            style={styles.avatar} 
          />
          <Text style={[styles.userName, { color: colors.text }]}>Aditya Patty</Text>
          <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{session?.email || "aditya@example.com"}</Text>
          <View style={[styles.domainBadge, { backgroundColor: colors.border }]}>
            <Text style={[styles.domainText, { color: colors.primary }]}>{session?.domain || "company.atlassian.net"}</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <FontAwesome5 name="microphone" size={24} color={colors.primary} style={styles.statIcon} />
            <Text style={[styles.statBoxNumber, { color: colors.text }]}>{totalVoiceTasks}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.textSecondary }]}>Voice Tasks</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <FontAwesome5 name="check-circle" size={24} color={colors.successText} style={styles.statIcon} />
            <Text style={[styles.statBoxNumber, { color: colors.text }]}>{totalSynced}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.textSecondary }]}>Synced</Text>
          </View>
        </View>

        <View style={{ flex: 1 }} />

        {/* Logout Button */}
        <TouchableOpacity style={[styles.logoutButton, { backgroundColor: colors.dangerBg }]} onPress={signOut}>
          <FontAwesome5 name="sign-out-alt" size={16} color={colors.dangerText} style={{ marginRight: 8 }} />
          <Text style={[styles.logoutText, { color: colors.dangerText }]}>Log Out</Text>
        </TouchableOpacity>
        
        <Text style={[styles.appVersion, { color: colors.placeholder }]}>Jira Voice Task App v1.0.0</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: "bold" },
  content: { flex: 1, padding: 20 },
  profileCard: { borderRadius: 8, padding: 24, alignItems: "center", borderWidth: 1, marginBottom: 24 },
  avatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 16 },
  userName: { fontSize: 22, fontWeight: "bold", marginBottom: 4 },
  userEmail: { fontSize: 14, marginBottom: 16 },
  domainBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  domainText: { fontSize: 12, fontWeight: "600" },
  statsGrid: { flexDirection: "row", justifyContent: "space-between" },
  statBox: { flex: 1, borderRadius: 8, padding: 20, alignItems: "center", borderWidth: 1, marginHorizontal: 6 },
  statIcon: { marginBottom: 12 },
  statBoxNumber: { fontSize: 24, fontWeight: "bold" },
  statBoxLabel: { fontSize: 12, marginTop: 4 },
  logoutButton: { flexDirection: "row", padding: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  logoutText: { fontSize: 16, fontWeight: "bold" },
  appVersion: { textAlign: "center", fontSize: 12, marginBottom: 20 },
});
