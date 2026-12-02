# PetVida

Aplicativo móvel multiplataforma (Android e iOS) desenvolvido em **React Native (Expo)** para controle de vacinas, rotina de cuidados de animais de estimação e localização de clínicas veterinárias e pet shops próximos.

**Integrantes:** Enzo Dos Santos Pagliochi, João Vitor Koch.

**Alinhamento aos ODS (ONU):**
- **ODS 3 – Saúde e Bem-Estar:** prevenção de zoonoses por meio do acompanhamento do calendário vacinal e vermifugação.
- **ODS 15 – Vida Terrestre:** incentivo à guarda responsável e ao bem-estar animal.

## Principais Funcionalidades

- **Autenticação segura com Firebase Auth**: cadastro com verificação obrigatória de e-mail, login com persistência via `AsyncStorage`, recuperação de senha e edição de perfil do tutor.
- **Gestão completa de Pets (Firestore)**: cadastro, edição, visualização detalhada e exclusão em cascata (removendo vacinas, cuidados e imagens vinculadas no Supabase Storage).
- **Carteira de Vacinação inteligente**: cálculo automático do status vacinal (`EM_DIA`, `PROXIMA` até 15 dias e `ATRASADA`), validação de datas de reforço e anexo de foto do comprovante/carteirinha via câmera ou galeria.
- **Rotina de Cuidados**: controle de vermífugos, medicamentos, banhos e consultas com marcação de conclusão e feedback tátil (`expo-haptics`).
- **Mapa com Geolocalização**: localização em tempo real via GPS (`expo-location`), mapa interativo com **Leaflet** (`react-native-webview` + tiles ArcGIS), busca de clínicas veterinárias e pet shops próximos (OpenStreetMap Overpass/Nominatim + geocodificação), cálculo de distância e abertura de rotas no Google Maps / Apple Maps.
- **Armazenamento de mídia na nuvem (Supabase Storage)**: fotos de pets, avatar do tutor e comprovantes de vacinação enviados em Base64/ArrayBuffer para o Supabase Storage, gravando a URL pública no Firestore e removendo os arquivos automaticamente ao excluir registros.

## Tecnologias Utilizadas

- **Expo SDK 58** & **React Native**
- **Expo Router** (navegação em Stack e Tabs baseada em arquivos)
- **React Native Paper** (interface Material Design 3)
- **Firebase** (`Authentication` e `Cloud Firestore`)
- **Supabase Storage** (`@supabase/supabase-js` e `base64-arraybuffer`)
- **Expo Location**, **React Native WebView (Leaflet)**, **Expo Image Picker**, **Expo File System**, **Expo Notifications** e **Expo Haptics**
- **date-fns** (cálculo de idades e status vacinal)

## Estrutura de Pastas

```text
petvida/
├── app/                          # Rotas e layouts do Expo Router
│   ├── _layout.jsx               # Layout raiz (PaperProvider, AuthProvider e proteção de rotas)
│   ├── (auth)/                   # Rotas de login e cadastro
│   ├── (tabs)/                   # Abas inferiores (Início, Mapa e Perfil)
│   └── pet/                      # Detalhes do pet e formulários (pet, vacina e cuidado)
├── src/
│   ├── components/               # Componentes reutilizáveis (CartaoPet, SeloStatus, EstadoCarregamento, EstadoVazio, EstadoErro)
│   ├── config/                   # Configuração do Firebase, Supabase, credenciais e tema do Paper
│   ├── contexts/                 # AuthContext (estado global de autenticação)
│   ├── converters/               # firebaseConverter genérico para o Firestore
│   ├── models/                   # Classes de domínio (BaseModel, Usuario, Pet, Vacina, Cuidado)
│   ├── screens/                  # Telas do aplicativo
│   ├── services/                 # Serviços Firestore e Supabase Storage (.js)
│   └── utils/                    # Funções auxiliares (statusVacina)
├── app.json                      # Configurações nativas, plugins e permissões
└── eas.json                      # Perfis de build (APK via EAS Build)
```

## Configuração do Firebase

As credenciais reais do Firebase ficam isoladas em `src/config/firebase-credentials.ts` (ignorado pelo Git).

1. Copie o arquivo de exemplo:
   ```bash
   cp src/config/firebase-credentials.example.ts src/config/firebase-credentials.ts
   ```
   *(No Windows PowerShell: `Copy-Item src\config\firebase-credentials.example.ts src\config\firebase-credentials.ts`)*

2. Abra `src/config/firebase-credentials.ts` e preencha `firebaseConfig` com as chaves do seu projeto no **Firebase Console** (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

3. No Firebase Console, ative:
   - **Authentication** (provedor E-mail/Senha)
   - **Cloud Firestore**

## Configuração do Supabase Storage

As credenciais reais do Supabase ficam isoladas em `src/config/supabase-credentials.js` (ignorado pelo Git).

1. Copie o arquivo de exemplo:
   ```bash
   cp src/config/supabase-credentials.example.js src/config/supabase-credentials.js
   ```
   *(No Windows PowerShell: `Copy-Item src\config\supabase-credentials.example.js src\config\supabase-credentials.js`)*

2. Abra `src/config/supabase-credentials.js` e preencha `supabaseConfig` com a URL do projeto (`url`), a chave pública (`anonKey`) e o nome do bucket público (`bucket`, padrão `petvida-media`) criado no painel do **Supabase Storage**.

## Executando o Projeto Localmente

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Inicie o servidor de desenvolvimento do Expo:
   ```bash
   npx expo start
   ```

3. Abra o aplicativo no celular usando o **Expo Go** (escaneando o QR Code) ou em um emulador Android/iOS.

## Gerando o APK com EAS Build

Para gerar o arquivo `.apk` de entrega usando o perfil `preview` configurado em `eas.json`:

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

## 📄 Documentação do Projeto

- [Projeto de Sistema - PetVida (PDF)](<./docs/Projeto de Sistema - PetVida.pdf>)