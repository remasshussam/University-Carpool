import { NavigationContainer } from "@react-navigation/native";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "./src/global.css";

import { DialogHost } from "@/components/AppDialog";
import AppNavigator from "@/navigation/AppNavigator";
import { navigationRef } from "@/navigation/navigationRef";

SplashScreen.preventAutoHideAsync();

export default function App() {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef}>
        <AppNavigator />
      </NavigationContainer>
      <DialogHost />
    </SafeAreaProvider>
  );
}
