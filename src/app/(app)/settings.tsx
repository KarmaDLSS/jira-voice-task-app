import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView, Modal, FlatList, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useAuth } from "../../ctx/authcontext";
// @ts-ignore
import { encode } from "base-64";

const SettingSelector = ({ label, icon, items, selectedValue, onSelect, isLoading, authHeader }: any) => {
  const [modalVisible, setModalVisible] = useState(false);

  const getIconUrl = (item: any) => {
    if (!item) return null;
    if (item.avatarUrls?.["24x24"]) return item.avatarUrls["24x24"];
    if (item.avatarUrls?.["32x32"]) return item.avatarUrls["32x32"];
    if (item.avatarUrls?.["48x48"]) return item.avatarUrls["48x48"];
    if (item.iconUrl) return item.iconUrl;
    return null;
  };

  const renderIcon = (item: any, style: any) => {
    const iconUrl = getIconUrl(item);
    if (!iconUrl) return null;
    return (
      <Image source={{ uri: iconUrl, headers: authHeader ? { Authorization: authHeader } : undefined }} style={style} contentFit="cover" />
    );
  };

  return (
    <>
      <TouchableOpacity style={styles.settingRow} onPress={() => setModalVisible(true)} disabled={isLoading}>
        <View style={styles.settingLeft}>
          <FontAwesome5 name={icon} size={18} color="#0052CC" style={styles.settingIcon} />
          <Text style={styles.settingText}>{label}</Text>
        </View>
        <View style={styles.settingRight}>
          {isLoading ? (
            <ActivityIndicator size="small" color="#A5ADBA" />
          ) : (
            <>
              {selectedValue && renderIcon(selectedValue, { width: 16, height: 16, marginRight: 8, borderRadius: 2 })}
              <Text style={styles.settingValue}>{selectedValue?.name || "Select"}</Text>
              <Ionicons name="chevron-forward" size={20} color="#A5ADBA" />
            </>
          )}
        </View>
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <View style={styles.innerModalOverlay}>
          <View style={styles.innerModalContent}>
            <Text style={styles.modalHeader}>Select {label}</Text>
            <FlatList
              data={items}
              keyExtractor={(item: any) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.modalItem} onPress={() => { onSelect(item); setModalVisible(false); }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    {renderIcon(item, { width: 24, height: 24, marginRight: 12, borderRadius: 4 })}
                    <Text style={styles.modalItemText}>{item.name}</Text>
                  </View>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default function SettingsScreen() {
  const { session } = useAuth();
  const authHeader = session ? `Basic ${encode(`${session.email}:${session.apiToken}`)}` : undefined;

  const [projects, setProjects] = useState<any[]>([]);
  const [issueTypes, setIssueTypes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // In a real app, these defaults might be saved in AsyncStorage or a Zustand store
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [selectedIssueType, setSelectedIssueType] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!session) return;
      setIsLoading(true);
      try {
        const headers = { Authorization: authHeader!, Accept: "application/json" };
        
        const projRes = await fetch(`https://${session.domain}/rest/api/3/project`, { headers });
        if (projRes.ok) {
          const projs = await projRes.json();
          setProjects(projs);
          if (projs.length > 0) setSelectedProject(projs[0]);
        }
  
        const typeRes = await fetch(`https://${session.domain}/rest/api/3/issuetype`, { headers });
        if (typeRes.ok) {
          const types = await typeRes.json();
          const filteredTypes = types.filter((t: any) => !t.subtask).filter((t: any, idx: number, self: any[]) => idx === self.findIndex((type) => type.name === t.name));
          setIssueTypes(filteredTypes);
          if (filteredTypes.length > 0) setSelectedIssueType(filteredTypes[0]);
        }
      } catch (error) {
        console.error("Failed to fetch settings data", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [session]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Jira Preferences</Text>
        <View style={styles.card}>
          <SettingSelector
            label="Default Project"
            icon="project-diagram"
            items={projects}
            selectedValue={selectedProject}
            onSelect={setSelectedProject}
            isLoading={isLoading}
            authHeader={authHeader}
          />
          
          <View style={styles.divider} />
          
          <SettingSelector
            label="Default Issue Type"
            icon="bug"
            items={issueTypes}
            selectedValue={selectedIssueType}
            onSelect={setSelectedIssueType}
            isLoading={isLoading}
            authHeader={authHeader}
          />
        </View>

        <Text style={styles.sectionTitle}>Voice & Audio</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="language" size={18} color="#0052CC" style={styles.settingIcon} />
              <Text style={styles.settingText}>Auto-detect Language</Text>
            </View>
            <Switch value={true} trackColor={{ true: "#0052CC" }} />
          </View>
          
          <View style={styles.divider} />
          
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="volume-up" size={18} color="#0052CC" style={styles.settingIcon} />
              <Text style={styles.settingText}>Play success sound</Text>
            </View>
            <Switch value={true} trackColor={{ true: "#0052CC" }} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Data Management</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="sync" size={18} color="#0052CC" style={styles.settingIcon} />
              <Text style={styles.settingText}>Force Sync Pending Tasks</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="trash" size={18} color="#BF2600" style={styles.settingIcon} />
              <Text style={[styles.settingText, { color: "#BF2600" }]}>Clear Local Cache</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F4F5F7" },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: "bold", color: "#172B4D" },
  content: { padding: 20 },
  sectionTitle: { fontSize: 14, fontWeight: "bold", color: "#6B778C", marginBottom: 8, textTransform: "uppercase", marginTop: 16 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#DFE1E6", overflow: "hidden" },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  settingLeft: { flexDirection: "row", alignItems: "center" },
  settingIcon: { width: 24, textAlign: "center", marginRight: 12 },
  settingText: { fontSize: 16, color: "#172B4D" },
  settingRight: { flexDirection: "row", alignItems: "center" },
  settingValue: { fontSize: 16, color: "#5E6C84", marginRight: 8 },
  divider: { height: 1, backgroundColor: "#DFE1E6", marginLeft: 52 },
  
  /* Modal Styles */
  innerModalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(9, 30, 66, 0.54)" },
  innerModalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: "60%", padding: 20 },
  modalHeader: { fontSize: 18, fontWeight: "bold", color: "#172B4D", marginBottom: 16 },
  modalItem: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#EBECF0" },
  modalItemText: { fontSize: 16, color: "#172B4D" },
  modalCloseBtn: { marginTop: 20, padding: 16, backgroundColor: "#F4F5F7", borderRadius: 8, alignItems: "center" },
  modalCloseText: { color: "#42526E", fontWeight: "bold" },
});
