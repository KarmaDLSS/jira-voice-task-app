import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView, Modal, FlatList, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useAuth } from "../../ctx/authcontext";
import { useTheme } from "../../hooks/use-theme";
// @ts-ignore
import { encode } from "base-64";

const SettingSelector = ({ label, icon, items, selectedValue, onSelect, isLoading, authHeader }: any) => {
  const [modalVisible, setModalVisible] = useState(false);
  const colors = useTheme();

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
          <FontAwesome5 name={icon} size={18} color={colors.primary} style={styles.settingIcon} />
          <Text style={[styles.settingText, { color: colors.text }]}>{label}</Text>
        </View>
        <View style={styles.settingRight}>
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.placeholder} />
          ) : (
            <>
              {selectedValue && renderIcon(selectedValue, { width: 16, height: 16, marginRight: 8, borderRadius: 2 })}
              <Text style={[styles.settingValue, { color: colors.textSecondary }]}>{selectedValue?.name || "Select"}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
            </>
          )}
        </View>
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <View style={[styles.innerModalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.innerModalContent, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalHeader, { color: colors.text }]}>Select {label}</Text>
            <FlatList
              data={items}
              keyExtractor={(item: any) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity style={[styles.modalItem, { borderBottomColor: colors.border }]} onPress={() => { onSelect(item); setModalVisible(false); }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    {renderIcon(item, { width: 24, height: 24, marginRight: 12, borderRadius: 4 })}
                    <Text style={[styles.modalItemText, { color: colors.text }]}>{item.name}</Text>
                  </View>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.background }]} onPress={() => setModalVisible(false)}>
              <Text style={[styles.modalCloseText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default function SettingsScreen() {
  const colors = useTheme();
  const { session, getApiConfig } = useAuth();
  const apiConfig = getApiConfig();
  const authHeader = apiConfig?.headers?.Authorization;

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
        if (!apiConfig) return;
        const { baseUrl, headers } = apiConfig;
        
        const projRes = await fetch(`${baseUrl}/project`, { headers });
        if (projRes.ok) {
          const projs = await projRes.json();
          setProjects(projs);
          if (projs.length > 0) setSelectedProject(projs[0]);
        }
  
        const typeRes = await fetch(`${baseUrl}/issuetype`, { headers });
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Jira Preferences</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingSelector
            label="Default Project"
            icon="project-diagram"
            items={projects}
            selectedValue={selectedProject}
            onSelect={setSelectedProject}
            isLoading={isLoading}
            authHeader={authHeader}
          />
          
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          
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

        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Voice & Audio</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="language" size={18} color={colors.primary} style={styles.settingIcon} />
              <Text style={[styles.settingText, { color: colors.text }]}>Auto-detect Language</Text>
            </View>
            <Switch value={true} trackColor={{ true: colors.primary }} />
          </View>
          
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="volume-up" size={18} color={colors.primary} style={styles.settingIcon} />
              <Text style={[styles.settingText, { color: colors.text }]}>Play success sound</Text>
            </View>
            <Switch value={true} trackColor={{ true: colors.primary }} />
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Data Management</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="sync" size={18} color={colors.primary} style={styles.settingIcon} />
              <Text style={[styles.settingText, { color: colors.text }]}>Force Sync Pending Tasks</Text>
            </View>
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <FontAwesome5 name="trash" size={18} color={colors.dangerText} style={styles.settingIcon} />
              <Text style={[styles.settingText, { color: colors.dangerText }]}>Clear Local Cache</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: "bold" },
  content: { padding: 20 },
  sectionTitle: { fontSize: 14, fontWeight: "bold", marginBottom: 8, textTransform: "uppercase", marginTop: 16 },
  card: { borderRadius: 8, borderWidth: 1, overflow: "hidden" },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  settingLeft: { flexDirection: "row", alignItems: "center" },
  settingIcon: { width: 24, textAlign: "center", marginRight: 12 },
  settingText: { fontSize: 16 },
  settingRight: { flexDirection: "row", alignItems: "center" },
  settingValue: { fontSize: 16, marginRight: 8 },
  divider: { height: 1, marginLeft: 52 },
  
  /* Modal Styles */
  innerModalOverlay: { flex: 1, justifyContent: "flex-end" },
  innerModalContent: { borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: "60%", padding: 20 },
  modalHeader: { fontSize: 18, fontWeight: "bold", marginBottom: 16 },
  modalItem: { paddingVertical: 16, borderBottomWidth: 1 },
  modalItemText: { fontSize: 16 },
  modalCloseBtn: { marginTop: 20, padding: 16, borderRadius: 8, alignItems: "center" },
  modalCloseText: { fontWeight: "bold" },
});
