import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  SectionList,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { FontAwesome5 } from "@expo/vector-icons";
import { useAuth } from "../../ctx/authcontext";
import { useTaskStore, LocalTask } from "../../store/taskStore";
import TaskDetailsModal from "../../components/TaskDetailsModal";
import { useAudioRecorder, AudioModule, RecordingPresets, setAudioModeAsync } from "expo-audio";
import * as FileSystem from 'expo-file-system';
import { useTheme, useThemeMode } from "../../hooks/use-theme";
// @ts-ignore
import { encode } from "base-64";

type FilterTab = 'All' | 'Synced' | 'Pending' | 'Failed';

export default function TasksScreen() {
  const colors = useTheme();
  const { themeMode, setThemeMode } = useThemeMode();
  const { session, signOut, getApiConfig } = useAuth();

  const { tasks: localTasks } = useTaskStore();

  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isDetailsVisible, setIsDetailsVisible] = useState(false);

  const [jiraTasks, setJiraTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);

  useEffect(() => {
    (async () => {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    })();
  }, []);

  const handleRecordPress = async () => {
    if (isRecording) await stopRecording();
    else await startRecording();
  };

  async function startRecording() {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        Alert.alert("Permission Denied", "Microphone access is required.");
        return;
      }
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start recording", err);
    }
  }

  async function stopRecording() {
    try {
      await audioRecorder.stop();
      setIsRecording(false);
      const uri = audioRecorder.uri;
      if (uri) processVoiceCommand(uri);
    } catch (err) {
      console.error("Failed to stop recording", err);
    }
  }

  async function processVoiceCommand(uri: string) {
    const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
    if (!apiKey) {
      Alert.alert("Missing API Key", "EXPO_PUBLIC_GROQ_API_KEY is not set.");
      return;
    }
    setIsProcessingVoice(true);
    try {
      const file = new FileSystem.File(uri);
      const whisperRes = await file.upload("https://api.groq.com/openai/v1/audio/transcriptions", {
        fieldName: "file",
        mimeType: "audio/m4a",
        httpMethod: "POST",
        uploadType: FileSystem.UploadType.MULTIPART,
        headers: { Authorization: `Bearer ${apiKey}` },
        parameters: { model: "whisper-large-v3-turbo", language: "en", temperature: "0" },
      });

      if (whisperRes.status !== 200) throw new Error("Whisper API failed");
      const transcript = JSON.parse(whisperRes.body).text;
      if (transcript) {
        setSearchQuery(transcript);
      }
    } catch (error: any) {
      Alert.alert("Voice Processing Failed", error.message);
    } finally {
      setIsProcessingVoice(false);
    }
  }

  const fetchData = async () => {
    if (!session) return;
    try {
      const apiConfig = getApiConfig();
      if (!apiConfig) return;

      const jql = encodeURIComponent('project IS NOT EMPTY ORDER BY created DESC');
      const searchRes = await fetch(`${apiConfig.baseUrl}/search/jql?jql=${jql}&fields=summary,project,created,priority`, { headers: apiConfig.headers });
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        setJiraTasks(searchData.issues || []);
      } else {
        const errData = await searchRes.json().catch(() => ({}));
        console.error("Search API failed:", searchRes.status, errData);
      }
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    fetchData();
  }, [session]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchData();
  };

  // Combine and format tasks
  const combinedTasks = useMemo(() => {
    let all: any[] = [];

    // Add Jira Tasks (Synced)
    jiraTasks.forEach(issue => {
      all.push({
        id: issue.id,
        key: issue.key,
        title: issue.fields?.summary || "No Title",
        projectName: issue.fields?.project?.name || "Unknown Project",
        date: new Date(issue.fields?.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
        priority: issue.fields?.priority?.name || "Medium",
        status: 'Synced',
      });
    });

    // Add Local Tasks (Pending/Failed)
    localTasks.forEach(task => {
      // Don't show local tasks that are synced, since they should appear from Jira API
      if (task.status === 'synced') return;

      all.push({
        id: task.id,
        key: task.jiraKey || 'PENDING',
        title: task.title,
        projectName: task.projectName,
        date: new Date(task.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
        priority: task.priority,
        status: task.status === 'failed' ? 'Failed' : 'Pending',
      });
    });

    // Filter by Search
    if (searchQuery) {
      const q = searchQuery.toLowerCase().replace(/\s+/g, '');
      all = all.filter(t =>
        t.title.toLowerCase().replace(/\s+/g, '').includes(q) ||
        t.key.toLowerCase().replace(/\s+/g, '').includes(q)
      );
    }

    // Filter by Tab
    if (activeTab !== 'All') {
      all = all.filter(t => t.status === activeTab);
    }

    // Group by Project
    const grouped = all.reduce((acc, curr) => {
      if (!acc[curr.projectName]) acc[curr.projectName] = [];
      acc[curr.projectName].push(curr);
      return acc;
    }, {} as Record<string, any[]>);

    return Object.keys(grouped).map(projectName => ({
      title: projectName,
      data: grouped[projectName]
    }));
  }, [jiraTasks, localTasks, activeTab, searchQuery]);

  const renderTask = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => {
        setSelectedTask(item);
        setIsDetailsVisible(true);
      }}
    >
      <View style={styles.taskHeader}>
        <Text style={[styles.taskTitle, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
        <View style={[styles.statusBadge, item.status === 'Synced' ? { backgroundColor: colors.successBg } : item.status === 'Pending' ? { backgroundColor: colors.warningBg } : { backgroundColor: colors.dangerBg }]}>
          <Text style={[styles.statusText, item.status === 'Synced' ? { color: colors.successText } : item.status === 'Pending' ? { color: colors.warningText } : { color: colors.dangerText }]}>
            {item.status}
          </Text>
        </View>
      </View>
      <Text style={[styles.taskKey, { color: colors.textSecondary }]}>{item.key}</Text>
      <View style={styles.taskFooter}>
        <Text style={[styles.taskDate, { color: colors.placeholder }]}>{item.date}</Text>
        <Text style={[styles.taskPriority, { color: colors.placeholder }]}> • <Text style={{ fontWeight: 'bold' }}>{item.priority}</Text></Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Image source={require("../../../assets/images/splashscreen.png")} style={styles.logo} contentFit="contain" />
        <Text style={[styles.headerTitle, { color: colors.primary }]}>Task List</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity
            style={[styles.themeToggle, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
          >
            <FontAwesome5 name={themeMode === 'dark' ? 'sun' : 'moon'} size={14} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={signOut} style={{ padding: 8 }}>
            <FontAwesome5 name="sign-out-alt" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <FontAwesome5 name="search" size={16} color={colors.iconDefault} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
          placeholder="Search tasks or story"
          placeholderTextColor={colors.placeholder}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <TouchableOpacity style={styles.micIcon} onPress={handleRecordPress} disabled={isProcessingVoice}>
          {isProcessingVoice ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <FontAwesome5 name="microphone" size={16} color={isRecording ? colors.micActiveIcon : colors.iconDefault} />
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.filterIcon}>
          <FontAwesome5 name="filter" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={[styles.tabsContainer, { borderBottomColor: colors.border }]}>
        {(['All', 'Synced', 'Pending', 'Failed'] as FilterTab[]).map((tab) => (
          <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && { borderBottomColor: colors.activeTabBorder, borderBottomWidth: 3 }]} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, { color: activeTab === tab ? colors.activeTab : colors.inactiveTab, fontWeight: activeTab === tab ? "bold" : "normal" }]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading && !isRefreshing ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <SectionList
          sections={combinedTasks}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderTask}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={[styles.sectionHeader, { color: colors.text }]}>{title}</Text>
          )}
          contentContainerStyle={styles.listContent}
          onRefresh={handleRefresh}
          refreshing={isRefreshing}
          ListEmptyComponent={() => (
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No tasks found.</Text>
          )}
        />
      )}

      <TaskDetailsModal
        visible={isDetailsVisible}
        onClose={() => setIsDetailsVisible(false)}
        task={selectedTask}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  logo: { width: 40, height: 40, borderRadius: 8 },
  themeToggle: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center", borderWidth: 1 },
  headerTitle: { fontSize: 22, fontWeight: "bold", flex: 1, textAlign: 'center' },
  searchContainer: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 },
  searchIcon: { position: 'absolute', left: 32, zIndex: 1 },
  searchInput: { flex: 1, borderWidth: 1, borderRadius: 8, padding: 10, paddingLeft: 36, paddingRight: 40, fontSize: 14 },
  micIcon: { position: 'absolute', right: 70, zIndex: 1, padding: 8 },
  filterIcon: { marginLeft: 12, padding: 8 },
  tabsContainer: { flexDirection: "row", justifyContent: "space-around", borderBottomWidth: 1, marginHorizontal: 20, marginBottom: 16 },
  tab: { paddingVertical: 10, paddingHorizontal: 16 },
  tabText: { fontSize: 15 },
  listContent: { paddingHorizontal: 20, paddingBottom: 80 },
  sectionHeader: { fontSize: 16, fontWeight: "bold", marginVertical: 12 },
  taskCard: { borderRadius: 8, padding: 16, marginBottom: 12, borderWidth: 1 },
  taskHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  taskTitle: { fontSize: 15, fontWeight: "500", flex: 1, marginRight: 12 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: "bold" },
  taskKey: { fontSize: 13, marginBottom: 12 },
  taskFooter: { flexDirection: "row", alignItems: "center" },
  taskDate: { fontSize: 12 },
  taskPriority: { fontSize: 12 },
  emptyText: { textAlign: "center", marginTop: 40, fontSize: 16 },
});
