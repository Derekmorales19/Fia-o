import React from 'react';
import { useLanguage } from "@/contexts/LanguageContext";
import { ExclamationTriangle } from "react-bootstrap-icons";

const UserNotRegisteredError = () => {
    const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-white to-slate-50">
      <div className="max-w-md w-full p-8 bg-white rounded-lg shadow-lg border border-slate-100">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 mb-6 rounded-full bg-orange-100">
            <ExclamationTriangle className="w-8 h-8 text-orange-600" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-4">{t("Access Restricted")}</h1>
          <p className="text-slate-600 mb-8">
            {t("You are not registered to use this application. Please contact the app administrator to request access.")}
          </p>
          <div className="p-4 bg-slate-50 rounded-md text-sm text-slate-600">
            <p>{t("If you believe this is an error, you can:")}</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>{t("Verify you are logged in with the correct account")}</li>
              <li>{t("Contact the app administrator for access")}</li>
              <li>{t("Try logging out and back in again")}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserNotRegisteredError;