import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
} from "react-native";
import { Image } from "expo-image";
import { useAudioRecorder, AudioModule, RecordingPresets, setAudioModeAsync } from "expo-audio";
import * as FileSystem from 'expo-file-system';
import { FontAwesome5 } from "@expo/vector-icons";
import { useAuth } from "../ctx/authcontext";
import { JiraProject } from "@/interfaces/MyProjects";
import { useTaskStore } from "../store/taskStore";
import DateTimePicker from '@react-native-community/datetimepicker';
// @ts-ignore
import { encode } from "base-64";

const CustomSelector = ({ label, items, selectedValue, onSelect, placeholder, isLoading, authHeader }: any) => {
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
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.dropdownSim} onPress={() => setModalVisible(true)} disabled={isLoading}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {!isLoading && selectedValue && renderIcon(selectedValue, { width: 20, height: 20, marginRight: 8, borderRadius: 4 })}
          <Text style={selectedValue ? styles.inputTextDark : styles.inputText}>
            {isLoading ? "Loading..." : selectedValue?.name || placeholder}
          </Text>
        </View>
        {isLoading ? <ActivityIndicator size="small" color="#6B778C" /> : <FontAwesome5 name="caret-down" size={16} color="#6B778C" />}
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
    </View>
  );
};

interface CreateTaskModalProps {
  visible: boolean;
  onClose: () => void;
  onTaskCreated: () => void;
  projects: JiraProject[];
  issueTypes: any[];
  priorities: any[];
  isLoadingData: boolean;
}

export default function CreateTaskModal({ visible, onClose, onTaskCreated, projects, issueTypes, priorities, isLoadingData }: CreateTaskModalProps) {
  const { session } = useAuth();
  const authHeader = session ? `Basic ${encode(`${session.email}:${session.apiToken}`)}` : undefined;
  const addTask = useTaskStore((state) => state.addTask);
  const updateTask = useTaskStore((state) => state.updateTask);

  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [selectedIssueType, setSelectedIssueType] = useState<any>(null);
  const [selectedPriority, setSelectedPriority] = useState<any>(null);
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      if (!transcript) throw new Error("No transcription received.");

      const projectNames = projects.map((p) => p.name).join(", ");
      const issueTypeNames = issueTypes.map((t) => t.name).join(", ");
      const priorityNames = priorities.map((p) => p.name).join(", ");
      const prompt = `You are a Jira assistant. Extract info to create a Jira issue.
      Available Projects: [${projectNames}]
      Available Issue Types: [${issueTypeNames}]
      Available Priorities: [${priorityNames}]
      Transcript: "${transcript}"
      Return valid JSON object: { projectName, issueTypeName, priorityName, title, description, dueDate (YYYY-MM-DD) }`;

      const chatRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
          response_format: { type: "json_object" }
        }),
      });

      if (!chatRes.ok) throw new Error("Chat API failed");
      const resultJson = JSON.parse((await chatRes.json()).choices[0].message.content);

      if (resultJson.projectName) {
        const matched = projects.find((p) => p.name.toLowerCase() === resultJson.projectName.toLowerCase());
        if (matched) setSelectedProject(matched);
      }
      if (resultJson.issueTypeName) {
        const matched = issueTypes.find((t) => t.name.toLowerCase() === resultJson.issueTypeName.toLowerCase());
        if (matched) setSelectedIssueType(matched);
      }
      if (resultJson.title) setSummary(resultJson.title);
      if (resultJson.description) setDescription(resultJson.description);
      if (resultJson.priorityName) {
        const matched = priorities.find((p) => p.name.toLowerCase() === resultJson.priorityName.toLowerCase());
        if (matched) setSelectedPriority(matched);
      }
      if (resultJson.dueDate) {
        const date = new Date(resultJson.dueDate);
        if (!isNaN(date.getTime())) setDueDate(date);
      }
    } catch (error: any) {
      Alert.alert("Voice Processing Failed", error.message);
    } finally {
      setIsProcessingVoice(false);
    }
  }

  const handleSubmit = async () => {
    if (!selectedProject || !selectedIssueType || !selectedPriority || !summary || !description) {
      Alert.alert("Missing Fields", "Please fill out all required fields.");
      return;
    }
    if (!session) return;

    setIsSubmitting(true);
    const localId = Date.now().toString();
    
    // Save locally as pending
    addTask({
      id: localId,
      title: summary,
      description,
      projectId: selectedProject.id,
      projectName: selectedProject.name,
      issueTypeId: selectedIssueType.id,
      issueTypeName: selectedIssueType.name,
      priority: selectedPriority.name,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    try {
      const adfDescription = {
        type: "doc",
        version: 1,
        content: [{ type: "paragraph", content: [{ text: description, type: "text" }] }],
      };
      const payload: any = {
        fields: {
          project: { id: selectedProject.id },
          summary,
          description: adfDescription,
          issuetype: { name: selectedIssueType.name },
          priority: { id: selectedPriority.id },
        },
      };

      if (dueDate) {
        payload.fields.duedate = dueDate.toISOString().split('T')[0];
      }

      const response = await fetch(`https://${session.domain}/rest/api/3/issue`, {
        method: "POST",
        headers: { Authorization: authHeader!, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        let errorMsg = "Failed to create task";
        if (data.errors && Object.keys(data.errors).length > 0) {
          errorMsg = Object.entries(data.errors).map(([k, v]) => `${k}: ${v}`).join(", ");
        } else if (data.errorMessages && data.errorMessages.length > 0) {
          errorMsg = data.errorMessages.join(", ");
        }
        throw new Error(errorMsg);
      }

      updateTask(localId, { status: 'synced', jiraKey: data.key });
      Alert.alert("Success", `Task created: ${data.key}`);
      
      // reset form
      setSummary("");
      setDescription("");
      setDueDate(null);
      setSelectedPriority(null);
      onTaskCreated();
      onClose();
    } catch (error: any) {
      updateTask(localId, { status: 'failed', error: error.message });
      Alert.alert("Failed to Sync", error.message + " (Saved as Failed)");
      onTaskCreated(); // still trigger refresh to show failed task
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Create New Task</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <FontAwesome5 name="times" size={24} color="#172B4D" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <CustomSelector
            label="Project:"
            items={projects}
            selectedValue={selectedProject}
            onSelect={setSelectedProject}
            placeholder="Select a project"
            isLoading={isLoadingData}
            authHeader={authHeader}
          />
          <CustomSelector
            label="Issue Type:"
            items={issueTypes}
            selectedValue={selectedIssueType}
            onSelect={setSelectedIssueType}
            placeholder="Select issue type"
            isLoading={isLoadingData}
            authHeader={authHeader}
          />

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Summary Title:</Text>
            <TextInput style={styles.input} placeholder="login issue on checkout" placeholderTextColor="#A5ADBA" value={summary} onChangeText={setSummary} />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description:</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="users are unable to login..."
              placeholderTextColor="#A5ADBA"
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
              textAlignVertical="top"
            />
          </View>

          <TouchableOpacity style={[styles.voiceButton, isRecording && styles.voiceButtonActive, isProcessingVoice && { opacity: 0.7 }]} onPress={handleRecordPress} disabled={isProcessingVoice}>
            <Text style={styles.voiceButtonText}>
              Voice To Text <Text style={styles.voiceButtonSubtext}>{isProcessingVoice ? "processing..." : isRecording ? "recording..." : "tap mic to record"}</Text>
            </Text>
            {isProcessingVoice ? <ActivityIndicator size="small" color="#0052CC" /> : <FontAwesome5 name="microphone" size={24} color={isRecording ? "#FF5630" : "#0052CC"} />}
          </TouchableOpacity>

          <CustomSelector
            label="Priority:"
            items={priorities}
            selectedValue={selectedPriority}
            onSelect={setSelectedPriority}
            placeholder="Select a priority"
            isLoading={isLoadingData}
            authHeader={authHeader}
          />

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Due Date:</Text>
            <TouchableOpacity style={styles.dropdownSim} onPress={() => setShowDatePicker(true)}>
              <Text style={dueDate ? styles.inputTextDark : styles.inputText}>
                {dueDate ? dueDate.toLocaleDateString() : "Select a due date (Optional)"}
              </Text>
              <FontAwesome5 name="calendar-alt" size={16} color="#6B778C" />
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker
                value={dueDate || new Date()}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) setDueDate(selectedDate);
                }}
              />
            )}
          </View>

          <TouchableOpacity style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]} onPress={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitButtonText}>Create Task</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F5F7" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 20, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#DFE1E6" },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#172B4D" },
  closeBtn: { padding: 4 },
  scrollContent: { padding: 24, paddingBottom: 100 },
  inputGroup: { marginBottom: 20 },
  label: { fontSize: 14, color: "#0052CC", marginBottom: 8, fontWeight: "500" },
  input: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DFE1E6", borderRadius: 8, padding: 12, fontSize: 14, color: "#172B4D" },
  dropdownSim: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DFE1E6", borderRadius: 8, padding: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inputText: { fontSize: 14, color: "#A5ADBA" },
  inputTextDark: { fontSize: 14, color: "#172B4D" },
  textArea: { height: 100 },
  voiceButton: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DFE1E6", borderRadius: 8, padding: 16, marginBottom: 20 },
  voiceButtonActive: { borderColor: "#FF5630", backgroundColor: "#FFF0ED" },
  voiceButtonText: { fontSize: 14, color: "#172B4D", fontWeight: "500" },
  voiceButtonSubtext: { color: "#A5ADBA", fontWeight: "normal" },
  submitButton: { backgroundColor: "#0052CC", borderRadius: 8, paddingVertical: 16, alignItems: "center", marginTop: 16, flexDirection: "row", justifyContent: "center" },
  submitButtonDisabled: { backgroundColor: "#A5ADBA" },
  submitButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "bold" },
  innerModalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(9, 30, 66, 0.54)" },
  innerModalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: "60%", padding: 20 },
  modalHeader: { fontSize: 18, fontWeight: "bold", color: "#172B4D", marginBottom: 16 },
  modalItem: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#EBECF0" },
  modalItemText: { fontSize: 16, color: "#172B4D" },
  modalCloseBtn: { marginTop: 20, padding: 16, backgroundColor: "#F4F5F7", borderRadius: 8, alignItems: "center" },
  modalCloseText: { color: "#42526E", fontWeight: "bold" },
});
