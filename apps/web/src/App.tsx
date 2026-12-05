import { Route, Routes } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import { AppShell } from './components/AppShell';
import { SafeWordGate } from './components/SafeWordGate';
import { AppPinLock } from './features/lock/AppPinLock';
import { HomePage } from './features/home/HomePage';
import { AssistantPage } from './features/assistant/AssistantPage';
import { ExposurePage } from './features/exposure/ExposurePage';
import { EvidencePage } from './features/evidence/EvidencePage';
import { EvidenceAddPage } from './features/evidence/EvidenceAddPage';
import { EvidenceDetailPage } from './features/evidence/EvidenceDetailPage';
import { EvidenceHistoryPage } from './features/evidence/EvidenceHistoryPage';
import { EvidenceIndexPage } from './features/evidence/EvidenceIndexPage';
import { EvidencePackPage } from './features/evidence/EvidencePackPage';
import { ScanPage } from './features/scan/ScanPage';
import { StopNciiPage } from './features/scan/StopNciiPage';
import { SosPage } from './features/sos/SosPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ExportPage } from './features/settings/ExportPage';
import { DeletePage } from './features/settings/DeletePage';
import { NotesPage } from './features/notes/NotesPage';
import { LoginPage } from './features/auth/pages/LoginPage';
import { RegisterPage } from './features/auth/pages/RegisterPage';
import { ForgotPasswordPage } from './features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from './features/auth/pages/ResetPasswordPage';

export function App() {
  return (
    <Routes>
      {/* Auth + decoy stay outside Safe Word & PIN gates */}
      <Route path={WebRoutes.login} element={<LoginPage />} />
      <Route path={WebRoutes.register} element={<RegisterPage />} />
      <Route path={WebRoutes.forgotPassword} element={<ForgotPasswordPage />} />
      <Route path={WebRoutes.resetPassword} element={<ResetPasswordPage />} />
      <Route path={WebRoutes.notes} element={<NotesPage />} />

      <Route element={<SafeWordGate />}>
        <Route path={WebRoutes.settingsExport} element={<ExportPage />} />
        <Route path={WebRoutes.settingsDelete} element={<DeletePage />} />

        <Route
          element={
            <AppPinLock>
              <AppShell />
            </AppPinLock>
          }
        >
          <Route path={WebRoutes.home} element={<HomePage />} />
          <Route path={WebRoutes.assistant} element={<AssistantPage />} />
          <Route path={WebRoutes.exposure} element={<ExposurePage />} />
          <Route path={WebRoutes.evidence} element={<EvidencePage />}>
            <Route index element={<EvidenceIndexPage />} />
            <Route path="add" element={<EvidenceAddPage />} />
            <Route path="pack" element={<EvidencePackPage />} />
            <Route path=":id/history" element={<EvidenceHistoryPage />} />
            <Route path=":id" element={<EvidenceDetailPage />} />
          </Route>
          <Route path={WebRoutes.scan} element={<ScanPage />} />
          <Route path={WebRoutes.stopncii} element={<StopNciiPage />} />
          <Route path={WebRoutes.sos} element={<SosPage />} />
          <Route path={WebRoutes.settings} element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
