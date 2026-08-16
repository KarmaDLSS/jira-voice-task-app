import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { FontAwesome5, MaterialCommunityIcons } from "@expo/vector-icons";
import { useTaskStore } from "../../store/taskStore";
import { useAuth } from "../../ctx/authcontext";
// @ts-ignore
import { encode } from "base-64";
import CreateTaskModal from "../../components/CreateTaskModal";

export default function HomeScreen() {
  const { tasks: localTasks } = useTaskStore();
  const { session } = useAuth();
  
  // Stats
  const today = new Date().toDateString();
  const createdTodayCount = localTasks.filter(t => new Date(t.createdAt).toDateString() === today).length;
  const pendingSyncCount = localTasks.filter(t => t.status === 'pending').length;

  // Task Creation State
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [issueTypes, setIssueTypes] = useState<any[]>([]);
  const [priorities, setPriorities] = useState<any[]>([]);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(true);

  const fetchMetadata = async () => {
    if (!session) return;
    try {
      const authHeader = `Basic ${encode(`${session.email}:${session.apiToken}`)}`;
      const headers = { Authorization: authHeader, Accept: "application/json" };
      
      const projRes = await fetch(`https://${session.domain}/rest/api/3/project`, { headers });
      if (projRes.ok) setProjects(await projRes.json());

      const typeRes = await fetch(`https://${session.domain}/rest/api/3/issuetype`, { headers });
      if (typeRes.ok) {
        const types = await typeRes.json();
        setIssueTypes(types.filter((t: any) => !t.subtask).filter((t: any, idx: number, self: any[]) => idx === self.findIndex((type: any) => type.name === t.name)));
      }

      const priorityRes = await fetch(`https://${session.domain}/rest/api/3/priority`, { headers });
      if (priorityRes.ok) setPriorities(await priorityRes.json());

    } catch (err: any) {
      console.error("Failed to fetch metadata:", err);
    } finally {
      setIsLoadingMetadata(false);
    }
  };

  useEffect(() => {
    setIsLoadingMetadata(true);
    fetchMetadata();
  }, [session]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Image source={require("../../../assets/images/splashscreen.png")} style={styles.logo} contentFit="contain" />
        <Text style={styles.headerTitle}>Dashboard</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Quick Stats Card */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{createdTodayCount}</Text>
            <Text style={styles.statLabel}>Created Today</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: "#FF8B00" }]}>{pendingSyncCount}</Text>
            <Text style={styles.statLabel}>Pending Sync</Text>
          </View>
        </View>

        {/* Quick Voice Action */}
        <View style={styles.voiceActionContainer}>
          <Text style={styles.voiceActionText}>Tap to create a task</Text>
          <TouchableOpacity style={styles.bigMicButton} onPress={() => setIsModalVisible(true)}>
            <FontAwesome5 name="microphone" size={40} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Recent Activity */}
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        <View style={styles.activityCard}>
          {localTasks.slice(0, 3).map((task) => (
            <View key={task.id} style={styles.activityRow}>
              <MaterialCommunityIcons 
                name={task.status === 'synced' ? "check-circle" : task.status === 'pending' ? "clock-outline" : "alert-circle"} 
                size={20} 
                color={task.status === 'synced' ? "#006644" : task.status === 'pending' ? "#FF8B00" : "#BF2600"} 
              />
              <Text style={styles.activityText} numberOfLines={1}>
                "{task.title}" {task.status === 'synced' ? `synced to ${task.jiraKey}` : task.status === 'pending' ? 'pending sync' : 'failed to sync'}
              </Text>
            </View>
          ))}
          {localTasks.length === 0 && (
            <Text style={{color: "#6B778C", textAlign: "center", paddingVertical: 10}}>No recent activity</Text>
          )}
        </View>
      </ScrollView>
      
      <CreateTaskModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onTaskCreated={() => setIsModalVisible(false)}
        projects={projects}
        issueTypes={issueTypes}
        priorities={priorities}
        isLoadingData={isLoadingMetadata}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F4F5F7" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  logo: { width: 40, height: 40 },
  headerTitle: { fontSize: 22, fontWeight: "bold", color: "#0052CC", flex: 1, textAlign: 'center' },
  content: { padding: 20 },
  statsCard: { flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 8, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: "#DFE1E6", justifyContent: "space-around" },
  statItem: { alignItems: "center" },
  statNumber: { fontSize: 28, fontWeight: "bold", color: "#172B4D" },
  statLabel: { fontSize: 13, color: "#6B778C", marginTop: 4 },
  statDivider: { width: 1, backgroundColor: "#DFE1E6", height: "100%" },
  voiceActionContainer: { alignItems: "center", marginVertical: 30 },
  voiceActionText: { fontSize: 16, color: "#5E6C84", marginBottom: 16 },
  bigMicButton: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#0052CC", justifyContent: "center", alignItems: "center", elevation: 8, shadowColor: "#0052CC", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  sectionTitle: { fontSize: 16, fontWeight: "bold", color: "#42526E", marginBottom: 12 },
  activityCard: { backgroundColor: "#FFFFFF", borderRadius: 8, padding: 16, borderWidth: 1, borderColor: "#DFE1E6" },
  activityRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  activityText: { fontSize: 14, color: "#172B4D", marginLeft: 12, flex: 1 },
});
