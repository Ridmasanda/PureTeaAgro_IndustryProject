import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps } from 'react';
import {
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeaderLogo } from '@/components/brand-header-logo';
import { FactoryOfficerBottomNav } from '@/components/factory-officer-bottom-nav';
import { ThemedText } from '@/components/themed-text';
import {
  createFactoryChemicalDistribution,
  createFactoryChemicalOrder,
  getFactoryChemicalDistributions,
  getFactoryChemicalOrderOptions,
  getFactoryChemicalOrders,
  getFactoryChemicalStock,
  submitFactoryChemicalOrder,
  updateFactoryChemicalOrder,
  type FactoryChemical,
  type FactoryChemicalDistribution,
  type FactoryChemicalOrder,
  type FactoryChemicalStock,
} from '@/services/factory-chemical-orders-api';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Unit = 'kg' | 'L' | 'g' | 'ml' | 'packs';
type OrderLineDraft = {
  approvedAgrochemicalId: string;
  productName: string;
  chemicalType: string;
  quantity: string;
  unit: Unit;
  expectedUsagePeriod: string;
  remarks: string;
};
type OrderDraft = { remarks: string; items: OrderLineDraft[] };
type PickerOption = { label: string; value: string };
type PickerState = {
  title: string;
  options: PickerOption[];
  onSelect: (value: string) => void;
};
type Screen = 'orders' | 'editor' | 'order-detail' | 'distribution-form' | 'distributions';

const green = '#075D38';
const units: Unit[] = ['kg', 'L', 'g', 'ml', 'packs'];
const activities = [
  'Plucking',
  'Pruning',
  'Fertilizer Application',
  'Chemical Application',
  'Weed Control',
  'Soil / Water Management',
  'Other',
];

function emptyLine(): OrderLineDraft {
  return {
    approvedAgrochemicalId: '',
    productName: '',
    chemicalType: '',
    quantity: '',
    unit: 'kg',
    expectedUsagePeriod: '',
    remarks: '',
  };
}

function colomboToday(): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function formatColomboDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Colombo',
  }).format(new Date(value));
}

export default function ChemicalOrderFlowScreen() {
  const [screen, setScreen] = useState<Screen>('orders');
  const [orders, setOrders] = useState<FactoryChemicalOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<FactoryChemicalOrder | null>(null);
  const [chemicals, setChemicals] = useState<FactoryChemical[]>([]);
  const [fieldOfficers, setFieldOfficers] = useState<{ id: string; fullName: string; employeeId: string | null }[]>([]);
  const [teaLands, setTeaLands] = useState<{ id: string; landName: string; farmerName: string }[]>([]);
  const [stock, setStock] = useState<FactoryChemicalStock[]>([]);
  const [distributions, setDistributions] = useState<FactoryChemicalDistribution[]>([]);
  const [orderDraft, setOrderDraft] = useState<OrderDraft>({ remarks: '', items: [emptyLine()] });
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [distribution, setDistribution] = useState({
    stockId: '',
    fieldOfficerId: '',
    teaLandId: '',
    quantity: '',
    activity: '',
    date: colomboToday(),
    remarks: '',
  });
  const [picker, setPicker] = useState<PickerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
        getFactoryChemicalOrders(),
        getFactoryChemicalOrderOptions(),
        getFactoryChemicalStock(),
        getFactoryChemicalDistributions(),
      ])
      .then(([orderRows, options, stockRows, distributionRows]) => {
        if (!active) return;
        setOrders(orderRows);
        setChemicals(options.chemicals);
        setFieldOfficers(options.fieldOfficers);
        setTeaLands(options.teaLands);
        setStock(stockRows);
        setDistributions(distributionRows);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load Factory Chemical Book.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openPicker = (
    title: string,
    options: PickerOption[],
    onSelect: (value: string) => void,
  ) => setPicker({ title, options, onSelect });

  const openNewOrder = () => {
    setSelectedOrder(null);
    setEditingOrderId(null);
    setOrderDraft({ remarks: '', items: [emptyLine()] });
    setNotice('');
    setError('');
    setScreen('editor');
  };

  const openEditOrder = (order: FactoryChemicalOrder) => {
    if (!order.canEdit) return;
    setEditingOrderId(order.id);
    setOrderDraft({
      remarks: order.remarks,
      items: order.items.map((item) => ({
        approvedAgrochemicalId: item.approvedAgrochemicalId,
        productName: item.productName ?? '',
        chemicalType: item.chemicalType ?? '',
        quantity: String(item.quantity),
        unit: item.unit,
        expectedUsagePeriod: item.expectedUsagePeriod,
        remarks: item.remarks,
      })),
    });
    setError('');
    setNotice('');
    setScreen('editor');
  };

  const updateLine = (index: number, field: keyof OrderLineDraft, value: string) => {
    setOrderDraft((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (
        itemIndex === index ? { ...item, [field]: value } : item
      )),
    }));
  };

  const saveOrder = async (submit: boolean) => {
    setError('');
    setNotice('');
    const validLines = orderDraft.items.filter((item) => (
      item.approvedAgrochemicalId
      && item.quantity.trim()
      && item.expectedUsagePeriod.trim()
    ));
    if (validLines.length === 0 || validLines.length !== orderDraft.items.length) {
      setError('Complete every chemical, quantity, and expected usage period before saving.');
      return;
    }

    setSaving(true);
    try {
      const input = {
        remarks: orderDraft.remarks,
        items: validLines.map((item) => ({
          approvedAgrochemicalId: item.approvedAgrochemicalId,
          quantity: Number(item.quantity),
          unit: item.unit,
          expectedUsagePeriod: item.expectedUsagePeriod,
          remarks: item.remarks,
        })),
      };
      const saved = editingOrderId
        ? await updateFactoryChemicalOrder(editingOrderId, input)
        : await createFactoryChemicalOrder(input);
      const result = submit ? await submitFactoryChemicalOrder(saved.id) : saved;
      setSelectedOrder(result);
      setEditingOrderId(result.id);
      setOrders(await getFactoryChemicalOrders());
      setNotice(submit ? 'Order submitted.' : 'Draft saved.');
      setScreen('order-detail');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the chemical order.');
    } finally {
      setSaving(false);
    }
  };

  const openDistributionForm = () => {
    setDistribution({
      stockId: '',
      fieldOfficerId: '',
      teaLandId: '',
      quantity: '',
      activity: '',
      date: colomboToday(),
      remarks: '',
    });
    setError('');
    setNotice('');
    setScreen('distribution-form');
  };

  const saveDistribution = async () => {
    setError('');
    setNotice('');
    if (
      !distribution.stockId
      || !distribution.fieldOfficerId
      || !distribution.teaLandId
      || !distribution.activity
      || !distribution.quantity.trim()
    ) {
      setError('Complete all required distribution fields.');
      return;
    }
    setSaving(true);
    try {
      await createFactoryChemicalDistribution({
        ...distribution,
        quantity: Number(distribution.quantity),
      });
      const [stockRows, distributionRows] = await Promise.all([
        getFactoryChemicalStock(),
        getFactoryChemicalDistributions(),
      ]);
      setStock(stockRows);
      setDistributions(distributionRows);
      setNotice('Distribution recorded from approved stock.');
      setScreen('distributions');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not record this distribution.');
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    if (screen === 'orders') {
      router.back();
    } else if (screen === 'editor') {
      setScreen(editingOrderId ? 'order-detail' : 'orders');
    } else {
      setScreen('orders');
    }
    setError('');
  };

  const selectedStock = stock.find((item) => item.id === distribution.stockId);
  const title = screen === 'orders'
    ? 'Chemical Order Book'
    : screen === 'editor'
      ? editingOrderId ? 'Edit Chemical Order' : 'Create Chemical Order'
      : screen === 'order-detail'
        ? 'Chemical Order Status'
        : screen === 'distribution-form'
          ? 'Chemical Distribution'
          : 'Distribution History';

  return (
    <ImageBackground
      source={require('@/assets/images/background.png')}
      resizeMode="cover"
      style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.overlay} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={21} color={green} />
          </Pressable>
          <ThemedText type="smallBold" style={styles.headerTitle}>{title}</ThemedText>
          <BrandHeaderLogo />
        </View>

        {error ? <MessageBox message={error} error /> : null}
        {notice ? <MessageBox message={notice} /> : null}
        {loading ? (
          <View style={styles.centerMessage}>
            <ThemedText type="small" style={styles.emptyText}>Loading Factory Chemical Book…</ThemedText>
          </View>
        ) : null}

        {!loading && screen === 'orders' ? (
          <View style={styles.listScreen}>
            <View style={styles.actionRow}>
              <PrimaryButton label="Create Order" icon="plus-circle-outline" onPress={openNewOrder} />
              <PrimaryButton label="Distribute Stock" icon="package-variant" onPress={openDistributionForm} secondary />
            </View>
            <Pressable accessibilityRole="button" onPress={() => setScreen('distributions')} style={styles.historyLink}>
              <MaterialCommunityIcons name="clipboard-list-outline" size={14} color={green} />
              <ThemedText type="smallBold" style={styles.historyLinkText}>View Distribution History</ThemedText>
              <MaterialCommunityIcons name="chevron-right" size={15} color={green} />
            </Pressable>
            <ThemedText type="smallBold" style={styles.sectionTitle}>Factory Chemical Orders</ThemedText>
            <ScrollView contentContainerStyle={styles.recordsList} showsVerticalScrollIndicator={false}>
              {orders.map((order) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View order ${order.id.slice(0, 8)}, status ${order.status}`}
                  key={order.id}
                  onPress={() => {
                    setSelectedOrder(order);
                    setNotice('');
                    setScreen('order-detail');
                  }}
                  style={({ pressed }) => [styles.orderCard, pressed && styles.pressed]}>
                  <View style={styles.orderCardTop}>
                    <View style={styles.orderIcon}>
                      <MaterialCommunityIcons name="flask-outline" size={15} color="#07844E" />
                    </View>
                    <View style={styles.orderCardBody}>
                      <ThemedText type="smallBold" style={styles.orderId}>
                        CO-{order.id.slice(0, 8).toUpperCase()}
                      </ThemedText>
                      <ThemedText type="small" style={styles.mutedText}>
                        {order.items.length} line item{order.items.length === 1 ? '' : 's'} · {order.createdByName}
                      </ThemedText>
                    </View>
                    <StatusPill status={order.status} />
                  </View>
                  {order.items.slice(0, 2).map((item) => (
                    <SummaryLine
                      key={item.id ?? item.approvedAgrochemicalId}
                      label={item.productName ?? 'Approved chemical'}
                      value={`${item.quantity} ${item.unit}`}
                    />
                  ))}
                  {order.items.length > 2 ? (
                    <ThemedText type="small" style={styles.moreText}>+{order.items.length - 2} more items</ThemedText>
                  ) : null}
                </Pressable>
              ))}
              {orders.length === 0 ? (
                <ThemedText type="small" style={styles.emptyText}>No chemical orders have been created for this factory.</ThemedText>
              ) : null}
            </ScrollView>
          </View>
        ) : null}

        {!loading && screen === 'editor' ? (
          <ScrollView
            contentContainerStyle={styles.formScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.explainerCard}>
              <MaterialCommunityIcons name="information-outline" size={15} color={green} />
              <ThemedText type="small" style={styles.explainerText}>
                Orders are saved as drafts until submitted. Submitted orders remain submitted; manager approval is not configured.
              </ThemedText>
            </View>
            {chemicals.length === 0 ? (
              <ThemedText type="small" style={styles.emptyText}>
                No active approved agrochemicals are configured for ordering.
              </ThemedText>
            ) : null}
            {orderDraft.items.map((item, index) => (
              <View key={`line-${index}`} style={styles.lineCard}>
                <View style={styles.lineHeader}>
                  <ThemedText type="smallBold" style={styles.sectionTitle}>Line item {index + 1}</ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove line item ${index + 1}`}
                    onPress={() => setOrderDraft((current) => ({
                      ...current,
                      items: current.items.filter((_, itemIndex) => itemIndex !== index),
                    }))}>
                    <MaterialCommunityIcons name="trash-can-outline" size={16} color="#A64D42" />
                  </Pressable>
                </View>
                <FormSelect
                  icon="flask-outline"
                  label="Approved Chemical"
                  placeholder="Select Chemical"
                  value={item.productName ? `${item.chemicalType}: ${item.productName}` : ''}
                  onPress={() => openPicker(
                    'Select Approved Chemical',
                    chemicals.map((chemical) => ({
                      label: `${chemical.chemicalType}: ${chemical.productName}`,
                      value: chemical.id,
                    })),
                    (value) => {
                      const chemical = chemicals.find((entry) => entry.id === value);
                      if (!chemical) return;
                      setOrderDraft((current) => ({
                        ...current,
                        items: current.items.map((line, itemIndex) => (
                          itemIndex === index
                            ? {
                              ...line,
                              approvedAgrochemicalId: chemical.id,
                              productName: chemical.productName,
                              chemicalType: chemical.chemicalType,
                            }
                            : line
                        )),
                      }));
                    },
                  )}
                />
                <View style={styles.quantityRow}>
                  <View style={styles.quantityInput}>
                    <FormInput
                      icon="scale-balance"
                      label="Quantity"
                      placeholder="Enter quantity"
                      value={item.quantity}
                      onChangeText={(value) => updateLine(index, 'quantity', value)}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={styles.unitPicker}>
                    <FormSelect
                      icon="scale"
                      label="Unit"
                      placeholder="Unit"
                      value={item.unit}
                      onPress={() => openPicker(
                        'Select Unit',
                        units.map((unit) => ({ label: unit, value: unit })),
                        (value) => updateLine(index, 'unit', value),
                      )}
                    />
                  </View>
                </View>
                <FormInput
                  icon="calendar-month-outline"
                  label="Expected Usage Period"
                  placeholder="e.g. This month"
                  value={item.expectedUsagePeriod}
                  onChangeText={(value) => updateLine(index, 'expectedUsagePeriod', value)}
                />
                <FormInput
                  icon="message-text-outline"
                  label="Line Remarks"
                  placeholder="Optional"
                  value={item.remarks}
                  onChangeText={(value) => updateLine(index, 'remarks', value)}
                />
              </View>
            ))}
            <PrimaryButton
              label="Add Line Item"
              icon="plus-circle-outline"
              onPress={() => setOrderDraft((current) => ({ ...current, items: [...current.items, emptyLine()] }))}
              secondary
            />
            <FormInput
              icon="file-document-outline"
              label="Order Remarks"
              placeholder="Optional order notes"
              value={orderDraft.remarks}
              onChangeText={(value) => setOrderDraft((current) => ({ ...current, remarks: value }))}
              multiline
            />
            <PrimaryButton
              label={saving ? 'Saving…' : 'Save Draft'}
              icon="content-save-outline"
              onPress={() => void saveOrder(false)}
              disabled={saving}
              secondary
            />
            <PrimaryButton
              label={saving ? 'Submitting…' : selectedOrder?.status === 'Submitted' ? 'Resubmit Order' : 'Submit Order'}
              icon="send-outline"
              onPress={() => void saveOrder(true)}
              disabled={saving}
            />
          </ScrollView>
        ) : null}

        {!loading && screen === 'order-detail' && selectedOrder ? (
          <ScrollView contentContainerStyle={styles.detailScreen} showsVerticalScrollIndicator={false}>
            <View style={styles.orderSummaryCard}>
              <View style={styles.orderCardTop}>
                <View>
                  <ThemedText type="small" style={styles.mutedText}>Order ID</ThemedText>
                  <ThemedText type="smallBold" style={styles.orderId}>
                    CO-{selectedOrder.id.slice(0, 8).toUpperCase()}
                  </ThemedText>
                </View>
                <StatusPill status={selectedOrder.status} />
              </View>
              <DetailRow label="Submitted" value={selectedOrder.submittedAt ? formatColomboDateTime(selectedOrder.submittedAt) : 'Not submitted'} />
              <DetailRow label="Created By" value={selectedOrder.createdByName} />
              <DetailRow label="Remarks" value={selectedOrder.remarks || '—'} last />
            </View>
            <View style={styles.chemicalsCard}>
              <ThemedText type="smallBold" style={styles.sectionTitle}>Chemicals & Quantities</ThemedText>
              {selectedOrder.items.map((item) => (
                <SummaryLine
                  key={item.id ?? item.approvedAgrochemicalId}
                  label={`${item.chemicalType ? `${item.chemicalType}: ` : ''}${item.productName ?? 'Approved chemical'}`}
                  value={`${item.quantity} ${item.unit}`}
                />
              ))}
              {selectedOrder.items.map((item) => (
                <View key={`period-${item.id ?? item.approvedAgrochemicalId}`} style={styles.itemNote}>
                  <ThemedText type="small" style={styles.mutedText}>
                    {item.expectedUsagePeriod}{item.remarks ? ` · ${item.remarks}` : ''}
                  </ThemedText>
                </View>
              ))}
            </View>
            <View style={styles.explainerCard}>
              <MaterialCommunityIcons name="information-outline" size={15} color={green} />
              <ThemedText type="small" style={styles.explainerText}>
                Status is {selectedOrder.status}. This Factory Officer workflow does not verify or approve orders.
              </ThemedText>
            </View>
            {selectedOrder.canEdit ? (
              <>
                <PrimaryButton
                  label="Edit Order"
                  icon="pencil-outline"
                  onPress={() => openEditOrder(selectedOrder)}
                  secondary
                />
                {selectedOrder.status === 'Draft' ? (
                  <PrimaryButton
                    label="Submit Order"
                    icon="send-outline"
                    onPress={async () => {
                      setSaving(true);
                      setError('');
                      try {
                        const submitted = await submitFactoryChemicalOrder(selectedOrder.id);
                        setSelectedOrder(submitted);
                        setOrders(await getFactoryChemicalOrders());
                      } catch (submitError) {
                        setError(submitError instanceof Error ? submitError.message : 'Could not submit the order.');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    disabled={saving}
                  />
                ) : null}
              </>
            ) : null}
          </ScrollView>
        ) : null}

        {!loading && screen === 'distribution-form' ? (
          <ScrollView
            contentContainerStyle={styles.formScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.explainerCard}>
              <MaterialCommunityIcons name="package-variant" size={15} color={green} />
              <ThemedText type="small" style={styles.explainerText}>
                Only approved stock assigned to this factory can be issued. The available quantity is reduced when a distribution is recorded.
              </ThemedText>
            </View>
            {stock.length === 0 ? (
              <ThemedText type="small" style={styles.emptyText}>
                No approved stock is available for this factory.
              </ThemedText>
            ) : (
              <>
                <FormSelect
                  icon="package-variant"
                  label="Approved Stock"
                  placeholder="Select stock"
                  value={selectedStock ? `${selectedStock.productName} · ${selectedStock.quantity} ${selectedStock.unit} available` : ''}
                  onPress={() => openPicker(
                    'Select Approved Stock',
                    stock.map((item) => ({
                      label: `${item.productName} · ${item.quantity} ${item.unit} available`,
                      value: item.id,
                    })),
                    (value) => setDistribution((current) => ({ ...current, stockId: value })),
                  )}
                />
                <FormInput
                  icon="calendar-outline"
                  label="Distribution Date (Asia/Colombo)"
                  placeholder="YYYY-MM-DD"
                  value={distribution.date}
                  onChangeText={(value) => setDistribution((current) => ({ ...current, date: value }))}
                />
                <FormSelect
                  icon="clipboard-list-outline"
                  label="Activity"
                  placeholder="Select Activity"
                  value={distribution.activity}
                  onPress={() => openPicker(
                    'Select Activity',
                    activities.map((activity) => ({ label: activity, value: activity })),
                    (value) => setDistribution((current) => ({ ...current, activity: value })),
                  )}
                />
                <FormInput
                  icon="cube-outline"
                  label={`Quantity${selectedStock ? ` (${selectedStock.unit})` : ''}`}
                  placeholder="Enter quantity"
                  value={distribution.quantity}
                  onChangeText={(value) => setDistribution((current) => ({ ...current, quantity: value }))}
                  keyboardType="decimal-pad"
                />
                <FormSelect
                  icon="account-outline"
                  label="Issued To"
                  placeholder="Select Field Officer"
                  value={fieldOfficers.find((officer) => officer.id === distribution.fieldOfficerId)?.fullName ?? ''}
                  onPress={() => openPicker(
                    'Select Field Officer',
                    fieldOfficers.map((officer) => ({
                      label: officer.employeeId ? `${officer.fullName} (${officer.employeeId})` : officer.fullName,
                      value: officer.id,
                    })),
                    (value) => setDistribution((current) => ({ ...current, fieldOfficerId: value })),
                  )}
                />
                <FormSelect
                  icon="map-marker-outline"
                  label="Tea Area / Field"
                  placeholder="Select Tea Land"
                  value={teaLands.find((land) => land.id === distribution.teaLandId)?.landName ?? ''}
                  onPress={() => openPicker(
                    'Select Tea Land',
                    teaLands.map((land) => ({
                      label: `${land.farmerName} · ${land.landName}`,
                      value: land.id,
                    })),
                    (value) => setDistribution((current) => ({ ...current, teaLandId: value })),
                  )}
                />
                <FormInput
                  icon="message-text-outline"
                  label="Remarks"
                  placeholder="Optional"
                  value={distribution.remarks}
                  onChangeText={(value) => setDistribution((current) => ({ ...current, remarks: value }))}
                  multiline
                />
                {fieldOfficers.length === 0 || teaLands.length === 0 ? (
                  <ThemedText type="small" style={styles.emptyText}>
                    This factory has no matching Field Officers or tea lands available for distribution.
                  </ThemedText>
                ) : null}
                <PrimaryButton
                  label={saving ? 'Recording…' : 'Record Distribution'}
                  icon="content-save-outline"
                  onPress={() => void saveDistribution()}
                  disabled={saving || fieldOfficers.length === 0 || teaLands.length === 0}
                />
              </>
            )}
          </ScrollView>
        ) : null}

        {!loading && screen === 'distributions' ? (
          <View style={styles.listScreen}>
            <PrimaryButton
              label="Record Distribution"
              icon="plus-circle-outline"
              onPress={openDistributionForm}
            />
            <ThemedText type="smallBold" style={styles.sectionTitle}>Distribution History</ThemedText>
            <ScrollView contentContainerStyle={styles.recordsList} showsVerticalScrollIndicator={false}>
              {distributions.map((record) => (
                <View key={record.id} style={styles.orderCard}>
                  <View style={styles.orderCardTop}>
                    <View style={styles.orderIcon}>
                      <MaterialCommunityIcons name="package-variant-closed" size={15} color="#07844E" />
                    </View>
                    <View style={styles.orderCardBody}>
                      <ThemedText type="smallBold" style={styles.orderId}>{record.productName}</ThemedText>
                      <ThemedText type="small" style={styles.mutedText}>{record.date} · {record.quantity} {record.unit}</ThemedText>
                    </View>
                  </View>
                  <SummaryLine label="Issued To" value={record.fieldOfficerName} />
                  <SummaryLine label="Tea Land" value={record.landName} />
                  <SummaryLine label="Activity" value={record.activity} />
                  {record.remarks ? <SummaryLine label="Remarks" value={record.remarks} /> : null}
                </View>
              ))}
              {distributions.length === 0 ? (
                <ThemedText type="small" style={styles.emptyText}>No chemical distributions have been recorded.</ThemedText>
              ) : null}
            </ScrollView>
          </View>
        ) : null}

        <FactoryOfficerBottomNav activeTab="Books" />
        <PickerModal
          picker={picker}
          onClose={() => setPicker(null)}
          onSelect={(value) => {
            picker?.onSelect(value);
            setPicker(null);
          }}
        />
      </SafeAreaView>
    </ImageBackground>
  );
}

function MessageBox({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <View style={[styles.messageBox, error && styles.errorBox]}>
      <ThemedText type="small" style={[styles.messageText, error && styles.errorText]}>{message}</ThemedText>
    </View>
  );
}

function FormLabel({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.formLabelRow}>
      <View style={styles.formIcon}>
        <MaterialCommunityIcons name={icon} size={13} color="#4A8060" />
      </View>
      <ThemedText type="small" style={styles.formLabel}>{label}</ThemedText>
    </View>
  );
}

function FormInput({
  icon,
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  keyboardType,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'decimal-pad';
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <View style={[styles.inputWrap, multiline && styles.multilineWrap]}>
        <TextInput
          accessibilityLabel={label}
          keyboardType={keyboardType}
          multiline={multiline}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#89968D"
          style={[styles.input, multiline && styles.multilineInput]}
          textAlignVertical={multiline ? 'top' : 'center'}
          value={value}
        />
      </View>
    </View>
  );
}

function FormSelect({
  icon,
  label,
  placeholder,
  value,
  onPress,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.formGroup}>
      <FormLabel icon={icon} label={label} />
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.inputWrap}>
        <ThemedText type="small" style={[styles.selectValue, !value && styles.placeholder]}>
          {value || placeholder}
        </ThemedText>
        <MaterialCommunityIcons name="chevron-down" size={16} color="#7A8D81" />
      </Pressable>
    </View>
  );
}

function PrimaryButton({
  label,
  icon,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        secondary && styles.secondaryButton,
        disabled && styles.disabledButton,
        pressed && styles.pressed,
      ]}>
      <MaterialCommunityIcons name={icon} size={15} color={secondary ? green : '#FFFFFF'} />
      <ThemedText type="smallBold" style={[styles.primaryButtonText, secondary && styles.secondaryButtonText]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function StatusPill({ status }: { status: string }) {
  const isSubmitted = status === 'Submitted';
  return (
    <View style={[styles.statusPill, !isSubmitted && styles.draftPill]}>
      <ThemedText type="smallBold" style={[styles.statusPillText, !isSubmitted && styles.draftPillText]}>
        {status}
      </ThemedText>
    </View>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryLine}>
      <ThemedText type="small" style={styles.summaryLabel}>{label}</ThemedText>
      <ThemedText type="small" style={styles.summaryValue}>{value}</ThemedText>
    </View>
  );
}

function DetailRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.detailRow, last && styles.lastDetailRow]}>
      <ThemedText type="small" style={styles.detailLabel}>{label}</ThemedText>
      <ThemedText type="smallBold" style={styles.detailValue}>{value}</ThemedText>
    </View>
  );
}

function PickerModal({
  picker,
  onSelect,
  onClose,
}: {
  picker: PickerState | null;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal transparent visible={picker !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <View style={styles.modalCard}>
          <ThemedText type="smallBold" style={styles.modalTitle}>{picker?.title ?? ''}</ThemedText>
          <ScrollView style={styles.modalOptions} keyboardShouldPersistTaps="handled">
            {picker?.options.map((option) => (
              <Pressable
                accessibilityRole="button"
                key={option.value}
                onPress={() => onSelect(option.value)}
                style={styles.modalOption}>
                <ThemedText type="small" style={styles.modalOptionText}>{option.label}</ThemedText>
              </Pressable>
            ))}
            {picker?.options.length === 0 ? (
              <ThemedText type="small" style={styles.emptyText}>No options are available.</ThemedText>
            ) : null}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.modalCancel}>
            <ThemedText type="smallBold" style={styles.modalCancelText}>Cancel</ThemedText>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(249, 253, 247, 0.80)',
  },
  safeArea: { flex: 1 },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43, 76, 53, 0.08)',
  },
  backButton: { width: 25, height: 34, alignItems: 'flex-start', justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#1B432E', fontSize: 12 },
  messageBox: {
    marginHorizontal: 10,
    marginTop: 7,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#E8F5EC',
  },
  errorBox: { backgroundColor: '#FCEAE7' },
  messageText: { color: '#126B3E', fontSize: 8 },
  errorText: { color: '#9C352D' },
  centerMessage: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listScreen: { flex: 1, paddingHorizontal: 10, paddingTop: 9, paddingBottom: 5 },
  actionRow: { flexDirection: 'row', gap: 6 },
  historyLink: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    marginTop: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  historyLinkText: { flex: 1, color: green, fontSize: 8 },
  sectionTitle: { color: '#35483B', fontSize: 9, marginTop: 7, marginBottom: 4 },
  recordsList: { flexGrow: 1, gap: 6, paddingBottom: 7 },
  orderCard: {
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2EAE1',
    backgroundColor: 'rgba(255,255,255,0.97)',
  },
  orderCardTop: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 5 },
  orderIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E1F4E8',
  },
  orderCardBody: { flex: 1 },
  orderId: { color: '#263A2D', fontSize: 9 },
  mutedText: { color: '#718077', fontSize: 7 },
  moreText: { color: '#718077', fontSize: 7, textAlign: 'right' },
  statusPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, backgroundColor: '#DFF3E5' },
  statusPillText: { color: '#13804C', fontSize: 7 },
  draftPill: { backgroundColor: '#E8ECE9' },
  draftPillText: { color: '#66756B' },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingLeft: 30,
    paddingVertical: 2,
  },
  summaryLabel: { flex: 1, color: '#627168', fontSize: 8 },
  summaryValue: { color: '#48594E', fontSize: 8, textAlign: 'right' },
  emptyText: { color: '#849087', fontSize: 8, textAlign: 'center', padding: 14 },
  formScreen: { flexGrow: 1, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 15 },
  detailScreen: { flexGrow: 1, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 15 },
  explainerCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 9,
    marginBottom: 8,
    borderRadius: 9,
    backgroundColor: '#E8F5EC',
  },
  explainerText: { flex: 1, color: '#42634C', fontSize: 8, lineHeight: 13 },
  lineCard: {
    padding: 8,
    marginBottom: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2EAE1',
    backgroundColor: 'rgba(255,255,255,0.97)',
  },
  lineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  formGroup: { marginBottom: 8 },
  formLabelRow: { minHeight: 18, flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 },
  formIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E4F3E8',
  },
  formLabel: { color: '#4B5C50', fontSize: 8 },
  inputWrap: {
    minHeight: 31,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 9,
    marginLeft: 31,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E0E7DF',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  input: { flex: 1, minHeight: 29, color: '#3E5145', fontSize: 9, paddingVertical: 0 },
  selectValue: { flex: 1, color: '#3E5145', fontSize: 9 },
  placeholder: { color: '#89968D' },
  multilineWrap: { minHeight: 50, alignItems: 'flex-start', paddingTop: 6 },
  multilineInput: { minHeight: 40 },
  quantityRow: { flexDirection: 'row', gap: 6 },
  quantityInput: { flex: 1 },
  unitPicker: { width: 95 },
  primaryButton: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 5,
    marginTop: 7,
    borderRadius: 8,
    backgroundColor: '#07804B',
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 9 },
  secondaryButton: { backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: '#BFD9C7' },
  secondaryButtonText: { color: green },
  disabledButton: { opacity: 0.5 },
  pressed: { opacity: 0.84 },
  orderSummaryCard: {
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E4EBE3',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  detailRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF2EE',
  },
  lastDetailRow: { borderBottomWidth: 0 },
  detailLabel: { color: '#758178', fontSize: 7 },
  detailValue: { flex: 1, color: '#435348', fontSize: 8, textAlign: 'right' },
  chemicalsCard: {
    padding: 10,
    marginTop: 7,
    marginBottom: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E4EBE3',
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  itemNote: { paddingLeft: 30, paddingTop: 2 },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(17, 39, 25, 0.35)',
  },
  modalCard: {
    maxHeight: '75%',
    padding: 13,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
  },
  modalTitle: { color: '#294334', fontSize: 10, marginBottom: 7 },
  modalOptions: { maxHeight: 320 },
  modalOption: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF3EF',
  },
  modalOptionText: { color: '#536359', fontSize: 9 },
  modalCancel: { alignItems: 'center', paddingTop: 10 },
  modalCancelText: { color: green, fontSize: 9 },
});
