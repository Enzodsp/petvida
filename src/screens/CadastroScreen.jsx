import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Dialog,
  Icon,
  IconButton,
  Portal,
  Surface,
  Text,
  TextInput,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [erro, setErro] = useState('');
  const [sucessoVisivel, setSucessoVisivel] = useState(false);

  const validarCampos = () => {
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim();

    if (!nomeLimpo) {
      return 'Informe seu nome completo.';
    }
    if (!emailLimpo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo)) {
      return 'Informe um endereço de e-mail válido.';
    }
    if (!senha || senha.length < 8) {
      return 'A senha deve conter no mínimo 8 caracteres.';
    }
    if (senha !== confirmarSenha) {
      return 'As senhas não conferem. Verifique e tente novamente.';
    }
    return null;
  };

  const handleRegister = async () => {
    setErro('');

    const erroValidacao = validarCampos();
    if (erroValidacao) {
      setErro(erroValidacao);
      return;
    }

    setSubmitting(true);
    try {
      await register(nome.trim(), email.trim(), senha);
      setSucessoVisivel(true);
    } catch (error) {
      setErro(
        error?.message || 'Não foi possível concluir o cadastro. Tente novamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleIrParaLogin = () => {
    setSucessoVisivel(false);
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <IconButton
          icon="arrow-left"
          size={24}
          iconColor="#0F172A"
          onPress={() => router.back()}
          disabled={submitting}
        />
        <Text variant="titleLarge" style={styles.topBarTitle}>
          Criar conta
        </Text>
        <View style={styles.topBarSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Surface style={styles.card} elevation={2}>
            <Text variant="bodyMedium" style={styles.cardDescription}>
              Preencha seus dados para começar a acompanhar vacinas e cuidados
              dos seus pets.
            </Text>

            <TextInput
              label="Nome completo"
              value={nome}
              onChangeText={(texto) => {
                setNome(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              autoCapitalize="words"
              autoComplete="name"
              left={<TextInput.Icon icon="account-outline" color="#64748B" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={submitting}
            />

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
              label="Senha (mín. 8 caracteres)"
              value={senha}
              onChangeText={(texto) => {
                setSenha(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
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
            />

            <TextInput
              label="Confirmar senha"
              value={confirmarSenha}
              onChangeText={(texto) => {
                setConfirmarSenha(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              secureTextEntry={!mostrarConfirmarSenha}
              autoCapitalize="none"
              left={<TextInput.Icon icon="lock-check-outline" color="#64748B" />}
              right={
                <TextInput.Icon
                  icon={
                    mostrarConfirmarSenha ? 'eye-off-outline' : 'eye-outline'
                  }
                  color="#64748B"
                  onPress={() => setMostrarConfirmarSenha((prev) => !prev)}
                />
              }
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={submitting}
              onSubmitEditing={handleRegister}
            />

            <View style={styles.infoCard}>
              <Icon source="email-check-outline" size={22} color="#0D9488" />
              <Text variant="bodySmall" style={styles.infoText}>
                Após o cadastro, enviaremos um link de validação para o seu
                e-mail. Você precisará confirmar o link para ativar sua conta e
                fazer login.
              </Text>
            </View>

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
              onPress={handleRegister}
              loading={submitting}
              disabled={submitting}
              style={styles.primaryButton}
              contentStyle={styles.primaryButtonContent}
              labelStyle={styles.primaryButtonLabel}
            >
              Cadastrar
            </Button>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={sucessoVisivel}
          onDismiss={handleIrParaLogin}
          style={styles.dialog}
        >
          <Dialog.Icon icon="email-check-outline" color="#10B981" size={40} />
          <Dialog.Title style={styles.dialogTitle}>
            Cadastro realizado!
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogMessage}>
              Enviamos um link de verificação para{' '}
              <Text style={styles.emailHighlight}>{email.trim()}</Text>.
              Acesse sua caixa de entrada (ou spam) e confirme seu e-mail antes
              de fazer login.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              mode="contained"
              onPress={handleIrParaLogin}
              style={styles.dialogButton}
            >
              Ir para o Login
            </Button>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#F8FAFC',
  },
  topBarTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  topBarSpacer: {
    width: 48,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
  },
  cardDescription: {
    color: '#64748B',
    marginBottom: 20,
    lineHeight: 20,
  },
  input: {
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  inputOutline: {
    borderRadius: 12,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    padding: 14,
    marginTop: 4,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  infoText: {
    color: '#115E59',
    flex: 1,
    lineHeight: 18,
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
  },
  primaryButtonContent: {
    height: 50,
  },
  primaryButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
  },
  dialogTitle: {
    textAlign: 'center',
    color: '#0F172A',
    fontWeight: '700',
  },
  dialogMessage: {
    textAlign: 'center',
    color: '#475569',
    lineHeight: 22,
  },
  emailHighlight: {
    fontWeight: '700',
    color: '#0F172A',
  },
  dialogButton: {
    borderRadius: 10,
  },
});
