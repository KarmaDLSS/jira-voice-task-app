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
// @ts-ignore
import { encode } from "base-64";

type FilterTab = 'All' | 'Synced' | 'Pending' | 'Failed';

export default function TasksScreen() {
  const { session, signOut } = useAuth();
  const authHeader = session ? `Basic ${encode(`${session.email}:${session.apiToken}`)}` : undefined;

  const { tasks: localTasks } = useTaskStore();

  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [searchQuery, setSearchQuery] = useState("");
  
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isDetailsVisible, setIsDetailsVisible] = useState(false);

  const [jiraTasks, setJiraTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = async () => {
    if (!session) return;
    try {
      const headers = { Authorization: authHeader!, Accept: "application/json" };
      
      const jql = encodeURIComponent('project IS NOT EMPTY ORDER BY created DESC');
      const searchRes = await fetch(`https://${session.domain}/rest/api/3/search/jql?jql=${jql}&fields=summary,project,created,priority`, { headers });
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
      style={styles.taskCard} 
      onPress={() => {
        setSelectedTask(item);
        setIsDetailsVisible(true);
      }}
    >
      <View style={styles.taskHeader}>
        <Text style={styles.taskTitle} numberOfLines={1}>{item.title}</Text>
        <View style={[styles.statusBadge, item.status === 'Synced' ? styles.badgeSynced : item.status === 'Pending' ? styles.badgePending : styles.badgeFailed]}>
          <Text style={[styles.statusText, item.status === 'Synced' ? styles.textSynced : item.status === 'Pending' ? styles.textPending : styles.textFailed]}>
            {item.status}
          </Text>
        </View>
      </View>
      <Text style={styles.taskKey}>{item.key}</Text>
      <View style={styles.taskFooter}>
        <Text style={styles.taskDate}>{item.date}</Text>
        <Text style={styles.taskPriority}> • <Text style={{fontWeight: 'bold'}}>{item.priority}</Text></Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Image source={require("../../../assets/images/splashscreen.png")} style={styles.logo} contentFit="contain" />
        <Text style={styles.headerTitle}>Task List</Text>
        <TouchableOpacity onPress={signOut} style={{ padding: 8 }}>
          <FontAwesome5 name="sign-out-alt" size={20} color="#0052CC" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <FontAwesome5 name="search" size={16} color="#A5ADBA" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search tasks or story"
          placeholderTextColor="#A5ADBA"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <TouchableOpacity style={styles.filterIcon}>
          <FontAwesome5 name="filter" size={18} color="#0052CC" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabsContainer}>
        {(['All', 'Synced', 'Pending', 'Failed'] as FilterTab[]).map((tab) => (
          <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && styles.activeTab]} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading && !isRefreshing ? (
        <ActivityIndicator size="large" color="#0052CC" style={{ marginTop: 40 }} />
      ) : (
        <SectionList
          sections={combinedTasks}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderTask}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={styles.sectionHeader}>{title}</Text>
          )}
          contentContainerStyle={styles.listContent}
          onRefresh={handleRefresh}
          refreshing={isRefreshing}
          ListEmptyComponent={() => (
            <Text style={styles.emptyText}>No tasks found.</Text>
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
  safeArea: { flex: 1, backgroundColor: "#F4F5F7" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  logo: { width: 40, height: 40 },
  headerTitle: { fontSize: 22, fontWeight: "bold", color: "#0052CC", flex: 1, textAlign: 'center' },
  searchContainer: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 },
  searchIcon: { position: 'absolute', left: 32, zIndex: 1 },
  searchInput: { flex: 1, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DFE1E6", borderRadius: 8, padding: 10, paddingLeft: 36, paddingRight: 40, fontSize: 14, color: "#172B4D" },
  filterIcon: { marginLeft: 12, padding: 8 },
  tabsContainer: { flexDirection: "row", justifyContent: "space-around", borderBottomWidth: 1, borderBottomColor: "#DFE1E6", marginHorizontal: 20, marginBottom: 16 },
  tab: { paddingVertical: 10, paddingHorizontal: 16 },
  activeTab: { borderBottomWidth: 3, borderBottomColor: "#0052CC" },
  tabText: { fontSize: 15, color: "#6B778C" },
  activeTabText: { color: "#0052CC", fontWeight: "bold" },
  listContent: { paddingHorizontal: 20, paddingBottom: 80 },
  sectionHeader: { fontSize: 16, fontWeight: "bold", color: "#42526E", marginVertical: 12 },
  taskCard: { backgroundColor: "#FFFFFF", borderRadius: 8, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "#DFE1E6" },
  taskHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  taskTitle: { fontSize: 15, color: "#172B4D", fontWeight: "500", flex: 1, marginRight: 12 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  badgeSynced: { backgroundColor: "#E3FCEF" },
  badgePending: { backgroundColor: "#FFFAE6" },
  badgeFailed: { backgroundColor: "#FFEBE6" },
  statusText: { fontSize: 12, fontWeight: "bold" },
  textSynced: { color: "#006644" },
  textPending: { color: "#FF8B00" },
  textFailed: { color: "#BF2600" },
  taskKey: { fontSize: 13, color: "#5E6C84", marginBottom: 12 },
  taskFooter: { flexDirection: "row", alignItems: "center" },
  taskDate: { fontSize: 12, color: "#A5ADBA" },
  taskPriority: { fontSize: 12, color: "#A5ADBA" },
  emptyText: { textAlign: "center", color: "#6B778C", marginTop: 40, fontSize: 16 },
});
