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
import { useTheme, useThemeMode } from "../../hooks/use-theme";

export default function HomeScreen() {
  const colors = useTheme();
  const { themeMode, setThemeMode } = useThemeMode();
  const { tasks: localTasks } = useTaskStore();
  const { session, getApiConfig } = useAuth();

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
      const apiConfig = getApiConfig();
      if (!apiConfig) return;
      const { baseUrl, headers } = apiConfig;

      const projRes = await fetch(`${baseUrl}/project`, { headers });
      if (projRes.ok) setProjects(await projRes.json());

      const typeRes = await fetch(`${baseUrl}/issuetype`, { headers });
      if (typeRes.ok) {
        const types = await typeRes.json();
        setIssueTypes(types.filter((t: any) => !t.subtask).filter((t: any, idx: number, self: any[]) => idx === self.findIndex((type: any) => type.name === t.name)));
      }

      const priorityRes = await fetch(`${baseUrl}/priority`, { headers });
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Image source={require("../../../assets/images/splashscreen.png")} style={styles.logo} contentFit="contain" />
        <Text style={[styles.headerTitle, { color: colors.primary }]}>Dashboard</Text>
        <TouchableOpacity
          style={[styles.themeToggle, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => setThemeMode(themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'dark' : 'dark')}
        >
          <FontAwesome5
            name={themeMode === 'dark' ? 'sun' : 'moon'}
            size={16}
            color={colors.primary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Quick Stats Card */}
        <View style={[styles.statsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: colors.text }]}>{createdTodayCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Created Today</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: colors.warningText }]}>{pendingSyncCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Pending Sync</Text>
          </View>
        </View>

        {/* Quick Voice Action */}
        <View style={styles.voiceActionContainer}>
          <Text style={[styles.voiceActionText, { color: colors.textSecondary }]}>Tap to create a task</Text>
          <TouchableOpacity style={[styles.bigMicButton, { backgroundColor: colors.primary, shadowColor: colors.primary }]} onPress={() => setIsModalVisible(true)}>
            <FontAwesome5 name="microphone" size={40} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Recent Activity */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
        <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {localTasks.slice(0, 3).map((task) => (
            <View key={task.id} style={styles.activityRow}>
              <MaterialCommunityIcons
                name={task.status === 'synced' ? "check-circle" : task.status === 'pending' ? "clock-outline" : "alert-circle"}
                size={20}
                color={task.status === 'synced' ? colors.successText : task.status === 'pending' ? colors.warningText : colors.dangerText}
              />
              <Text style={[styles.activityText, { color: colors.text }]} numberOfLines={1}>
                "{task.title}" {task.status === 'synced' ? `synced to ${task.jiraKey}` : task.status === 'pending' ? 'pending sync' : 'failed to sync'}
              </Text>
            </View>
          ))}
          {localTasks.length === 0 && (
            <Text style={{ color: colors.textSecondary, textAlign: "center", paddingVertical: 10 }}>No recent activity</Text>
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
  safeArea: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  logo: { width: 48, height: 48, borderRadius: 8 },
  themeToggle: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center", borderWidth: 1 },
  headerTitle: { fontSize: 22, fontWeight: "bold", flex: 1, textAlign: 'center' },
  content: { padding: 20 },
  statsCard: { flexDirection: "row", borderRadius: 8, padding: 20, marginBottom: 24, borderWidth: 1, justifyContent: "space-around" },
  statItem: { alignItems: "center" },
  statNumber: { fontSize: 28, fontWeight: "bold" },
  statLabel: { fontSize: 13, marginTop: 4 },
  statDivider: { width: 1, height: "100%" },
  voiceActionContainer: { alignItems: "center", marginVertical: 30 },
  voiceActionText: { fontSize: 16, marginBottom: 16 },
  bigMicButton: { width: 100, height: 100, borderRadius: 50, justifyContent: "center", alignItems: "center", elevation: 8, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  sectionTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 12 },
  activityCard: { borderRadius: 8, padding: 16, borderWidth: 1 },
  activityRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  activityText: { fontSize: 14, marginLeft: 12, flex: 1 },
});
