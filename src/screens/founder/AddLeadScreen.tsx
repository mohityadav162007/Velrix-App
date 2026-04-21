import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as XLSX from 'xlsx';
import { leadService } from '../../services/leadService';
import { Toast } from '../../components/Toast';

type TabMode = 'manual' | 'import';

interface ManualForm {
  businessName: string;
  address: string;
  phone: string;
  website: string;
  niche: string;
  email: string;
}

export const AddLeadScreen: React.FC<any> = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState<TabMode>('manual');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' | 'warning' });

  // ─── Manual Form State ─────────────────────────
  const [form, setForm] = useState<ManualForm>({
    businessName: '',
    address: '',
    phone: '',
    website: '',
    niche: '',
    email: '',
  });

  // ─── Import State ──────────────────────────────
  const [importedRows, setImportedRows] = useState<any[]>([]);
  const [fileName, setFileName] = useState('');
  const [importResult, setImportResult] = useState<{ inserted: number; errors: number } | null>(null);

  const updateForm = (key: keyof ManualForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // ─── Manual Submit ─────────────────────────────
  const handleManualSubmit = async () => {
    if (!form.businessName.trim()) {
      setToast({ visible: true, message: 'Business Name is required', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      await leadService.createLead({
        name: form.businessName.trim(),
        phone_or_instagram: form.phone.trim() || undefined,
        website: form.website.trim() || undefined,
        notes: form.address.trim() || undefined,
        niche: form.niche.trim() || undefined,
        email: form.email.trim() || undefined,
      });

      setToast({ visible: true, message: '✅ Lead added successfully!', type: 'success' });
      setForm({ businessName: '', address: '', phone: '', website: '', niche: '', email: '' });

      // Go back after a short delay
      setTimeout(() => navigation.goBack(), 1200);
    } catch (error: any) {
      setToast({ visible: true, message: error.message || 'Failed to add lead', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // ─── Excel Import ──────────────────────────────
  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];
      setFileName(file.name);
      setImportResult(null);

      // Read file content
      const fileContent = await FileSystem.readAsStringAsync(file.uri, {
        encoding: 'base64',
      });

      // Parse Excel
      const workbook = XLSX.read(fileContent, { type: 'base64' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rawData: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (rawData.length === 0) {
        setToast({ visible: true, message: 'The file appears to be empty', type: 'error' });
        return;
      }

      // Normalize column headers (case-insensitive match)
      const normalizedData = rawData.map((row) => {
        const normalized: any = {};
        Object.keys(row).forEach((key) => {
          const k = key.toLowerCase().trim();
          if (k.includes('business') || k.includes('name') || k === 'company') {
            normalized.businessName = String(row[key] || '').trim();
          } else if (k.includes('address') || k.includes('location') || k.includes('city')) {
            normalized.address = String(row[key] || '').trim();
          } else if (k.includes('phone') || k.includes('mobile') || k.includes('contact') || k.includes('number')) {
            normalized.phone = String(row[key] || '').trim();
          } else if (k.includes('website') || k.includes('url') || k.includes('web') || k.includes('site')) {
            normalized.website = String(row[key] || '').trim();
          }
        });
        return normalized;
      });

      // Also handle when column names match the exact 4 columns by position
      if (normalizedData.length > 0 && !normalizedData[0].businessName) {
        const headers = Object.keys(rawData[0]);
        if (headers.length >= 4) {
          const positionalData = rawData.map((row) => ({
            businessName: String(row[headers[0]] || '').trim(),
            address: String(row[headers[1]] || '').trim(),
            phone: String(row[headers[2]] || '').trim(),
            website: String(row[headers[3]] || '').trim(),
          }));
          setImportedRows(positionalData.filter((r) => r.businessName));
          setToast({
            visible: true,
            message: `📄 Found ${positionalData.filter((r) => r.businessName).length} leads in file`,
            type: 'success',
          });
          return;
        }
      }

      const validRows = normalizedData.filter((r) => r.businessName);
      setImportedRows(validRows);

      if (validRows.length === 0) {
        setToast({
          visible: true,
          message: 'No valid rows found. Ensure columns: Business Name, Address, Phone, Website',
          type: 'warning',
        });
      } else {
        setToast({
          visible: true,
          message: `📄 Found ${validRows.length} leads ready to import`,
          type: 'success',
        });
      }
    } catch (error: any) {
      console.error('File pick error:', error);
      setToast({ visible: true, message: error.message || 'Failed to read file', type: 'error' });
    }
  };

  const handleImportSubmit = async () => {
    if (importedRows.length === 0) {
      setToast({ visible: true, message: 'No leads to import', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const leads = importedRows.map((row) => ({
        name: row.businessName || 'Unknown',
        phone_or_instagram: row.phone || undefined,
        website: row.website || undefined,
        notes: row.address || undefined,
      }));

      const result = await leadService.bulkCreateLeads(leads);
      setImportResult(result);
      setToast({
        visible: true,
        message: `✅ ${result.inserted} leads imported successfully!`,
        type: 'success',
      });

      // Clear after success
      setTimeout(() => {
        setImportedRows([]);
        setFileName('');
        navigation.goBack();
      }, 1500);
    } catch (error: any) {
      setToast({ visible: true, message: error.message || 'Import failed', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Tab Switcher */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'manual' && styles.tabActive]}
            onPress={() => setActiveTab('manual')}
            activeOpacity={0.7}
          >
            <Text style={styles.tabIcon}>✏️</Text>
            <Text style={[styles.tabText, activeTab === 'manual' && styles.tabTextActive]}>
              Manual Entry
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'import' && styles.tabActive]}
            onPress={() => setActiveTab('import')}
            activeOpacity={0.7}
          >
            <Text style={styles.tabIcon}>📁</Text>
            <Text style={[styles.tabText, activeTab === 'import' && styles.tabTextActive]}>
              Import Excel
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── Manual Entry ─────────────────────── */}
        {activeTab === 'manual' && (
          <View style={styles.formSection}>
            <Text style={styles.formTitle}>Add New Lead</Text>
            <Text style={styles.formSubtitle}>Enter business details to create a lead</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Business Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Acme Corp"
                placeholderTextColor="#9CA3AF"
                value={form.businessName}
                onChangeText={(v) => updateForm('businessName', v)}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Address</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 123 Main St, City"
                placeholderTextColor="#9CA3AF"
                value={form.address}
                onChangeText={(v) => updateForm('address', v)}
              />
            </View>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>Phone</Text>
                <TextInput
                  style={styles.input}
                  placeholder="+91 98765..."
                  placeholderTextColor="#9CA3AF"
                  value={form.phone}
                  onChangeText={(v) => updateForm('phone', v)}
                  keyboardType="phone-pad"
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="email@..."
                  placeholderTextColor="#9CA3AF"
                  value={form.email}
                  onChangeText={(v) => updateForm('email', v)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Website</Text>
              <TextInput
                style={styles.input}
                placeholder="https://..."
                placeholderTextColor="#9CA3AF"
                value={form.website}
                onChangeText={(v) => updateForm('website', v)}
                autoCapitalize="none"
                keyboardType="url"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Niche / Industry</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. E-commerce, SaaS"
                placeholderTextColor="#9CA3AF"
                value={form.niche}
                onChangeText={(v) => updateForm('niche', v)}
              />
            </View>

            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleManualSubmit}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>Add Lead</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ─── Import Excel ─────────────────────── */}
        {activeTab === 'import' && (
          <View style={styles.formSection}>
            <Text style={styles.formTitle}>Import from Excel</Text>
            <Text style={styles.formSubtitle}>
              Upload an .xlsx or .csv file with columns:{'\n'}
              <Text style={styles.columnHighlight}>Business Name, Address, Phone, Website</Text>
            </Text>

            {/* File Picker */}
            <TouchableOpacity style={styles.filePickerButton} onPress={handlePickFile} activeOpacity={0.7}>
              <View style={styles.filePickerIcon}>
                <Text style={{ fontSize: 28 }}>📎</Text>
              </View>
              <View style={styles.filePickerContent}>
                <Text style={styles.filePickerTitle}>
                  {fileName || 'Tap to select file'}
                </Text>
                <Text style={styles.filePickerSubtitle}>
                  {fileName ? `${importedRows.length} leads found` : '.xlsx, .xls, or .csv'}
                </Text>
              </View>
              <View style={styles.filePickerBadge}>
                <Text style={{ fontSize: 14, color: '#6366F1' }}>Choose</Text>
              </View>
            </TouchableOpacity>

            {/* Preview */}
            {importedRows.length > 0 && (
              <View style={styles.previewSection}>
                <View style={styles.previewHeader}>
                  <Text style={styles.previewTitle}>Preview ({importedRows.length} rows)</Text>
                  <TouchableOpacity onPress={() => { setImportedRows([]); setFileName(''); }}>
                    <Text style={styles.clearButton}>Clear</Text>
                  </TouchableOpacity>
                </View>

                {/* Column Headers */}
                <View style={styles.previewRow}>
                  <Text style={[styles.previewCell, styles.previewHeaderCell, { flex: 2 }]}>Business</Text>
                  <Text style={[styles.previewCell, styles.previewHeaderCell, { flex: 1.5 }]}>Phone</Text>
                  <Text style={[styles.previewCell, styles.previewHeaderCell, { flex: 1.5 }]}>Website</Text>
                </View>

                {/* Data Rows (show first 10) */}
                {importedRows.slice(0, 10).map((row, index) => (
                  <View key={index} style={[styles.previewRow, index % 2 === 0 && styles.previewRowEven]}>
                    <Text style={[styles.previewCell, { flex: 2 }]} numberOfLines={1}>
                      {row.businessName || '—'}
                    </Text>
                    <Text style={[styles.previewCell, { flex: 1.5 }]} numberOfLines={1}>
                      {row.phone || '—'}
                    </Text>
                    <Text style={[styles.previewCell, { flex: 1.5 }]} numberOfLines={1}>
                      {row.website || '—'}
                    </Text>
                  </View>
                ))}

                {importedRows.length > 10 && (
                  <Text style={styles.moreRowsText}>
                    + {importedRows.length - 10} more rows
                  </Text>
                )}

                {/* Import Button */}
                <TouchableOpacity
                  style={[styles.submitButton, loading && styles.submitButtonDisabled, { marginTop: 16 }]}
                  onPress={handleImportSubmit}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.submitButtonText}>
                      Import {importedRows.length} Lead{importedRows.length !== 1 ? 's' : ''}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Import Success Result */}
            {importResult && (
              <View style={styles.resultCard}>
                <Text style={styles.resultIcon}>🎉</Text>
                <Text style={styles.resultTitle}>{importResult.inserted} Leads Imported</Text>
                {importResult.errors > 0 && (
                  <Text style={styles.resultError}>{importResult.errors} rows failed</Text>
                )}
              </View>
            )}

            {/* Instructions */}
            {importedRows.length === 0 && !fileName && (
              <View style={styles.instructionsCard}>
                <Text style={styles.instructionsTitle}>📋 File Format</Text>
                <View style={styles.instructionRow}>
                  <View style={styles.colBadge}><Text style={styles.colBadgeText}>A</Text></View>
                  <Text style={styles.instructionText}>Business Name</Text>
                </View>
                <View style={styles.instructionRow}>
                  <View style={styles.colBadge}><Text style={styles.colBadgeText}>B</Text></View>
                  <Text style={styles.instructionText}>Address</Text>
                </View>
                <View style={styles.instructionRow}>
                  <View style={styles.colBadge}><Text style={styles.colBadgeText}>C</Text></View>
                  <Text style={styles.instructionText}>Phone</Text>
                </View>
                <View style={styles.instructionRow}>
                  <View style={styles.colBadge}><Text style={styles.colBadgeText}>D</Text></View>
                  <Text style={styles.instructionText}>Website</Text>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => setToast({ ...toast, visible: false })}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  scrollContent: {
    paddingBottom: 40,
  },

  // ─── Tabs ──────────────────────────────────────
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  tabActive: {
    backgroundColor: '#6366F1',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  tabIcon: {
    fontSize: 16,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },

  // ─── Form ──────────────────────────────────────
  formSection: {
    paddingHorizontal: 16,
    marginTop: 24,
  },
  formTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    marginBottom: 24,
    lineHeight: 20,
  },
  columnHighlight: {
    fontWeight: '700',
    color: '#6366F1',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    letterSpacing: 0.3,
    marginBottom: 6,
    marginLeft: 4,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#1F2937',
  },
  inputRow: {
    flexDirection: 'row',
  },
  submitButton: {
    backgroundColor: '#6366F1',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  // ─── File Picker ───────────────────────────────
  filePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    gap: 14,
  },
  filePickerIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filePickerContent: {
    flex: 1,
  },
  filePickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  filePickerSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  filePickerBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
  },

  // ─── Preview ───────────────────────────────────
  previewSection: {
    marginTop: 20,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  clearButton: {
    fontSize: 13,
    fontWeight: '600',
    color: '#EF4444',
  },
  previewRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  previewRowEven: {
    backgroundColor: '#F9FAFB',
  },
  previewCell: {
    fontSize: 12,
    color: '#374151',
    paddingRight: 4,
  },
  previewHeaderCell: {
    fontWeight: '700',
    color: '#6B7280',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  moreRowsText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '600',
    paddingVertical: 8,
  },

  // ─── Result ────────────────────────────────────
  resultCard: {
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 24,
    marginTop: 20,
  },
  resultIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#059669',
  },
  resultError: {
    fontSize: 13,
    color: '#EF4444',
    marginTop: 4,
  },

  // ─── Instructions ──────────────────────────────
  instructionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  instructionsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  colBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  colBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#6366F1',
  },
  instructionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
});
