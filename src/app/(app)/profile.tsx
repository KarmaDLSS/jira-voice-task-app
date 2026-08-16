import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { FontAwesome5 } from "@expo/vector-icons";
import { useAuth } from "../../ctx/authcontext";
import { useTaskStore } from "../../store/taskStore";

export default function ProfileScreen() {
  const { session, signOut } = useAuth();
  const { tasks: localTasks } = useTaskStore();
  
  const totalVoiceTasks = localTasks.length;
  const totalSynced = localTasks.filter(t => t.status === 'synced').length;
  
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <View style={styles.content}>
        {/* User Info Card */}
        <View style={styles.profileCard}>
          <Image 
            source={{ uri: "https://ui-avatars.com/api/?name=User&background=0052CC&color=fff&size=128" }} 
            style={styles.avatar} 
          />
          <Text style={styles.userName}>Aditya Patty</Text>
          <Text style={styles.userEmail}>{session?.email || "aditya@example.com"}</Text>
          <View style={styles.domainBadge}>
            <Text style={styles.domainText}>{session?.domain || "company.atlassian.net"}</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <FontAwesome5 name="microphone" size={24} color="#0052CC" style={styles.statIcon} />
            <Text style={styles.statBoxNumber}>{totalVoiceTasks}</Text>
            <Text style={styles.statBoxLabel}>Voice Tasks</Text>
          </View>
          <View style={styles.statBox}>
            <FontAwesome5 name="check-circle" size={24} color="#006644" style={styles.statIcon} />
            <Text style={styles.statBoxNumber}>{totalSynced}</Text>
            <Text style={styles.statBoxLabel}>Synced</Text>
          </View>
        </View>

        <View style={{ flex: 1 }} />

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
          <FontAwesome5 name="sign-out-alt" size={16} color="#BF2600" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
        
        <Text style={styles.appVersion}>Jira Voice Task App v1.0.0</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F4F5F7" },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: "bold", color: "#172B4D" },
  content: { flex: 1, padding: 20 },
  profileCard: { backgroundColor: "#FFFFFF", borderRadius: 8, padding: 24, alignItems: "center", borderWidth: 1, borderColor: "#DFE1E6", marginBottom: 24 },
  avatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 16 },
  userName: { fontSize: 22, fontWeight: "bold", color: "#172B4D", marginBottom: 4 },
  userEmail: { fontSize: 14, color: "#5E6C84", marginBottom: 16 },
  domainBadge: { backgroundColor: "#E6ECF5", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  domainText: { color: "#0052CC", fontSize: 12, fontWeight: "600" },
  statsGrid: { flexDirection: "row", justifyContent: "space-between" },
  statBox: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 8, padding: 20, alignItems: "center", borderWidth: 1, borderColor: "#DFE1E6", marginHorizontal: 6 },
  statIcon: { marginBottom: 12 },
  statBoxNumber: { fontSize: 24, fontWeight: "bold", color: "#172B4D" },
  statBoxLabel: { fontSize: 12, color: "#6B778C", marginTop: 4 },
  logoutButton: { flexDirection: "row", backgroundColor: "#FFEBE6", padding: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  logoutText: { color: "#BF2600", fontSize: 16, fontWeight: "bold" },
  appVersion: { textAlign: "center", color: "#A5ADBA", fontSize: 12, marginBottom: 20 },
});
