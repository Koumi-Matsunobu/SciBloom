import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Session } from '@supabase/supabase-js';
import HomeScreen from './src/screens/HomeScreen';
import DetailScreen from './src/screens/DetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import UserProfileScreen from './src/screens/UserProfileScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import MessagesScreen from './src/screens/MessagesScreen';
import ChatScreen from './src/screens/ChatScreen';
import FeedbackScreen from './src/screens/FeedbackScreen';
import SubscriptionScreen from './src/screens/SubscriptionScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import { Article } from './src/data/articles';
import { supabase } from './src/services/supabase';

export type RootStackParamList = {
  Home: undefined;
  Detail: { article: Article };
  Settings: undefined;
  Profile: undefined;
  UserProfile: { userId: string };
  Library: undefined;
  Notifications: undefined;
  Messages: undefined;
  Chat: { conversationId: string; conversationName: string; isGroup: boolean };
  Feedback: undefined;
  Subscription: undefined;
  Login: undefined;
  Register: undefined;
  Onboarding: undefined;
  ResetPassword: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

async function checkOnboarded(userId: string): Promise<boolean> {
  const { data } = await supabase
    .from('profiles')
    .select('interests')
    .eq('id', userId)
    .single();
  return Array.isArray(data?.interests) && data.interests.length > 0;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [onboarded, setOnboarded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [needsPasswordReset, setNeedsPasswordReset] = useState(false);
  const navigationRef = useRef<any>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 8000);

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      clearTimeout(timeout);
      setSession(session);
      if (session) {
        try { setOnboarded(await checkOnboarded(session.user.id)); }
        catch { setOnboarded(true); }
      }
      setLoading(false);
    }).catch(() => {
      clearTimeout(timeout);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setSession(session);
        setNeedsPasswordReset(true);
        return;
      }
      setSession(session);
      if (session) {
        try {
          setOnboarded(await checkOnboarded(session.user.id));
        } catch {
          setOnboarded(true);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {session ? (
          <>
            {needsPasswordReset && <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />}
            {!onboarded && !needsPasswordReset && <Stack.Screen name="Onboarding" component={OnboardingScreen} />}
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Detail" component={DetailScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="UserProfile" component={UserProfileScreen} />
            <Stack.Screen name="Library" component={LibraryScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Messages" component={MessagesScreen} />
            <Stack.Screen name="Chat" component={ChatScreen} />
            <Stack.Screen name="Feedback" component={FeedbackScreen} />
            <Stack.Screen name="Subscription" component={SubscriptionScreen} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
