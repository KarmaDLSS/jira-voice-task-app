import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';

interface TaskDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  task: any;
}

export default function TaskDetailsModal({ visible, onClose, task }: TaskDetailsModalProps) {
  if (!task) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{task.key}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <FontAwesome5 name="times" size={24} color="#172B4D" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            <Text style={styles.taskTitle}>{task.title}</Text>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Project:</Text>
              <Text style={styles.detailValue}>{task.projectName}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Status:</Text>
              <View style={[styles.statusBadge, task.status === 'Synced' ? styles.badgeSynced : task.status === 'Pending' ? styles.badgePending : styles.badgeFailed]}>
                <Text style={[styles.statusText, task.status === 'Synced' ? styles.textSynced : task.status === 'Pending' ? styles.textPending : styles.textFailed]}>
                  {task.status}
                </Text>
              </View>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Priority:</Text>
              <Text style={styles.detailValue}>{task.priority}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date Created:</Text>
              <Text style={styles.detailValue}>{task.date}</Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 30, 66, 0.54)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '80%',
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#DFE1E6',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#5E6C84',
  },
  closeBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: 24,
  },
  taskTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#172B4D',
    marginBottom: 24,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  detailLabel: {
    width: 100,
    fontSize: 14,
    color: '#6B778C',
    fontWeight: '500',
  },
  detailValue: {
    flex: 1,
    fontSize: 15,
    color: '#172B4D',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeSynced: { backgroundColor: "#E3FCEF" },
  badgePending: { backgroundColor: "#FFFAE6" },
  badgeFailed: { backgroundColor: "#FFEBE6" },
  statusText: { fontSize: 12, fontWeight: "bold" },
  textSynced: { color: "#006644" },
  textPending: { color: "#FF8B00" },
  textFailed: { color: "#BF2600" },
});
