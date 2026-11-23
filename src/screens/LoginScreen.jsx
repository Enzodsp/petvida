import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Dialog,
  HelperText,
  Icon,
  Portal,
  Surface,
  Text,
  TextInput,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const { login, resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [erro, setErro] = useState('');

  const [dialogVisivel, setDialogVisivel] = useState(false);
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);
  const [erroRecuperacao, setErroRecuperacao] = useState('');
  const [sucessoRecuperacao, setSucessoRecuperacao] = useState('');

  const handleLogin = async () => {
    setErro('');

    if (!email.trim() || !senha) {
      setErro('Preencha seu e-mail e sua senha para entrar.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), senha);
      router.replace('/(tabs)');
    } catch (error) {
      setErro(
        error?.message || 'Não foi possível entrar. Verifique seus dados.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const abrirDialogRecuperacao = () => {
    setEmailRecuperacao(email.trim());
    setErroRecuperacao('');
    setSucessoRecuperacao('');
    setDialogVisivel(true);
  };

  const fecharDialogRecuperacao = () => {
    if (enviandoRecuperacao) return;
    setDialogVisivel(false);
  };

  const handleRecuperarSenha = async () => {
    setErroRecuperacao('');
    setSucessoRecuperacao('');

    if (!emailRecuperacao.trim()) {
      setErroRecuperacao('Informe o e-mail cadastrado na sua conta.');
      return;
    }

    setEnviandoRecuperacao(true);
    try {
      await resetPassword(emailRecuperacao.trim());
      setSucessoRecuperacao(
        'Enviamos um link de redefinição de senha para o seu e-mail. Verifique sua caixa de entrada e a pasta de spam.'
      );
    } catch (error) {
      setErroRecuperacao(
        error?.message || 'Não foi possível enviar o e-mail de recuperação.'
      );
    } finally {
      setEnviandoRecuperacao(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Icon source="paw" size={42} color="#0D9488" />
              <View style={styles.heartBadge}>
                <Icon source="heart" size={16} color="#FFFFFF" />
              </View>
            </View>
            <Text variant="headlineLarge" style={styles.title}>
              PetVida
            </Text>
            <Text variant="bodyLarge" style={styles.subtitle}>
              Cuide da saúde do seu pet
            </Text>
          </View>

          <Surface style={styles.card} elevation={2}>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Acesse sua conta
            </Text>

            <TextInput
              label="E-mail"
              value={email}
              onChangeText={(texto) => {
                setEmail(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              left={<TextInput.Icon icon="email-outline" color="#64748B" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={submitting}
            />

            <TextInput
              label="Senha"
              value={senha}
              onChangeText={(texto) => {
                setSenha(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              autoComplete="password"
              left={<TextInput.Icon icon="lock-outline" color="#64748B" />}
              right={
                <TextInput.Icon
                  icon={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                  color="#64748B"
                  onPress={() => setMostrarSenha((prev) => !prev)}
                />
              }
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={submitting}
              onSubmitEditing={handleLogin}
            />

            <TouchableOpacity
              onPress={abrirDialogRecuperacao}
              style={styles.forgotContainer}
              disabled={submitting}
            >
              <Text variant="labelLarge" style={styles.forgotText}>
                Esqueci minha senha
              </Text>
            </TouchableOpacity>

            {erro ? (
              <View style={styles.errorBox}>
                <Icon source="alert-circle-outline" size={18} color="#EF4444" />
                <Text variant="bodySmall" style={styles.errorText}>
                  {erro}
                </Text>
              </View>
            ) : null}

            <Button
              mode="contained"
              onPress={handleLogin}
              loading={submitting}
              disabled={submitting}
              style={styles.primaryButton}
              contentStyle={styles.primaryButtonContent}
              labelStyle={styles.primaryButtonLabel}
            >
              Entrar
            </Button>
          </Surface>

          <View style={styles.footer}>
            <Text variant="bodyMedium" style={styles.footerText}>
              Não tem conta?{' '}
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/register')}
              disabled={submitting}
            >
              <Text variant="labelLarge" style={styles.footerLink}>
                Cadastre-se
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={dialogVisivel}
          onDismiss={fecharDialogRecuperacao}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            Recuperar senha
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogDescription}>
              Informe o e-mail cadastrado para receber o link de redefinição de
              senha.
            </Text>

            <TextInput
              label="E-mail"
              value={emailRecuperacao}
              onChangeText={(texto) => {
                setEmailRecuperacao(texto);
                if (erroRecuperacao) setErroRecuperacao('');
              }}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              left={<TextInput.Icon icon="email-outline" color="#64748B" />}
              style={styles.dialogInput}
              outlineStyle={styles.inputOutline}
              disabled={enviandoRecuperacao}
            />

            {erroRecuperacao ? (
              <HelperText type="error" visible>
                {erroRecuperacao}
              </HelperText>
            ) : null}

            {sucessoRecuperacao ? (
              <View style={styles.successBox}>
                <Icon
                  source="check-circle-outline"
                  size={18}
                  color="#10B981"
                />
                <Text variant="bodySmall" style={styles.successText}>
                  {sucessoRecuperacao}
                </Text>
              </View>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={fecharDialogRecuperacao}
              disabled={enviandoRecuperacao}
              textColor="#64748B"
            >
              Fechar
            </Button>
            {!sucessoRecuperacao ? (
              <Button
                mode="contained"
                onPress={handleRecuperarSenha}
                loading={enviandoRecuperacao}
                disabled={enviandoRecuperacao}
                style={styles.dialogButton}
              >
                Enviar
              </Button>
            ) : null}
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoContainer: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  heartBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#F8FAFC',
  },
  title: {
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: '#64748B',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
  },
  cardTitle: {
    color: '#0F172A',
    fontWeight: '600',
    marginBottom: 18,
  },
  input: {
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  inputOutline: {
    borderRadius: 12,
  },
  forgotContainer: {
    alignSelf: 'flex-end',
    marginBottom: 16,
    paddingVertical: 4,
  },
  forgotText: {
    color: '#0D9488',
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    color: '#B91C1C',
    flex: 1,
  },
  primaryButton: {
    borderRadius: 12,
    marginTop: 4,
  },
  primaryButtonContent: {
    height: 50,
  },
  primaryButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    color: '#64748B',
  },
  footerLink: {
    color: '#0D9488',
    fontWeight: '700',
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
  },
  dialogTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  dialogDescription: {
    color: '#475569',
    marginBottom: 16,
  },
  dialogInput: {
    backgroundColor: '#FFFFFF',
  },
  dialogButton: {
    borderRadius: 10,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  successText: {
    color: '#065F46',
    flex: 1,
  },
});
