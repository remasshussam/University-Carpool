import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type DialogTone = 'success' | 'error' | 'warning' | 'info';

type DialogOptions = {
  title: string;
  message?: string;
  tone?: DialogTone;
  primaryLabel?: string;
  onPrimary?: () => void | Promise<void>;
  secondaryLabel?: string;
  onSecondary?: () => void;
  destructive?: boolean;
  dismissible?: boolean;
};

type ActiveDialog = DialogOptions & { id: number };

const toneStyles: Record<DialogTone, { background: string; icon: keyof typeof Ionicons.glyphMap }> = {
  success: { background: '#1A9A4A', icon: 'checkmark' },
  error: { background: '#EF4444', icon: 'close' },
  warning: { background: '#F59E0B', icon: 'warning' },
  info: { background: '#0B3C4D', icon: 'information' },
};

let nextId = 0;
let active: ActiveDialog | null = null;
const listeners = new Set<(dialog: ActiveDialog | null) => void>();

function emit() {
  listeners.forEach((listener) => listener(active));
}

function activeDialogId() {
  return active?.id ?? null;
}

export function showDialog(options: DialogOptions) {
  nextId += 1;
  active = {
    tone: 'info',
    primaryLabel: 'OK',
    dismissible: true,
    ...options,
    id: nextId,
  };
  emit();
}

export function hideDialog() {
  if (!active) {
    return;
  }
  active = null;
  emit();
}

function isPromise(value: void | Promise<void>): value is Promise<void> {
  return typeof (value as Promise<void> | undefined)?.then === 'function';
}

export function DialogHost() {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    const listener = (next: ActiveDialog | null) => {
      busyRef.current = false;
      setDialog(next);
      setBusy(false);
    };
    listeners.add(listener);
    listener(active);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const run = async (action: (() => void | Promise<void>) | undefined) => {
    if (!dialog || busyRef.current) {
      return;
    }

    const id = dialog.id;
    if (!action) {
      hideDialog();
      return;
    }

    try {
      const pending = action();
      if (isPromise(pending)) {
        busyRef.current = true;
        setBusy(true);
        await pending;
      }
      if (activeDialogId() === id) {
        hideDialog();
      }
    } finally {
      if (activeDialogId() === id || activeDialogId() === null) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  };

  const dismiss = () => {
    if (!dialog || busyRef.current || dialog.dismissible === false) {
      return;
    }
    hideDialog();
  };

  const tone = toneStyles[dialog?.tone ?? 'info'];
  const primaryLabel = dialog?.primaryLabel ?? 'OK';
  const primaryColor = dialog?.destructive ? '#EF4444' : '#1A9A4A';

  return (
    <Modal
      visible={dialog !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!dialog || busyRef.current) {
          return;
        }
        if (dialog.dismissible === false) {
          void run(dialog.onPrimary);
          return;
        }
        hideDialog();
      }}>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
          style={styles.scrim}
          onPress={dismiss}
        />
        {dialog ? (
          <View style={styles.card} onStartShouldSetResponder={() => true}>
            <View style={[styles.icon, { backgroundColor: tone.background }]}>
              <Ionicons name={tone.icon} size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>{dialog.title}</Text>
            {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
            <View style={styles.buttons}>
              {dialog.secondaryLabel ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void run(dialog.onSecondary)}
                  style={({ pressed }) => [
                    styles.button,
                    styles.secondaryButton,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}>
                  <Text style={styles.secondaryLabel}>{dialog.secondaryLabel}</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy, busy }}
                disabled={busy}
                onPress={() => void run(dialog.onPrimary)}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: primaryColor, opacity: busy || pressed ? 0.7 : 1 },
                ]}>
                {busy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryLabel}>{primaryLabel}</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    paddingVertical: 28,
    paddingHorizontal: 24,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
    color: '#0B3C4D',
  },
  message: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#6B7280',
  },
  buttons: {
    flexDirection: 'row',
    width: '100%',
    marginTop: 24,
    gap: 8,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    backgroundColor: '#F3F4F6',
  },
  primaryLabel: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryLabel: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
});
