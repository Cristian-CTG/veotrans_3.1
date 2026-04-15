import { View, Text } from "react-native";
import React from "react";
import { AboutScreen, AdScreen, HomeScreen, LockScreen, MovieOfScreen, MovieScreen, MoviesScreen, MusicScreen, SetupScreen, SwitchScreen, VideoScreen, WelcomeScreen } from "./screens";
import { createStackNavigator } from "@react-navigation/stack";
import { NavigationContainer } from "@react-navigation/native";

const Stack = createStackNavigator();

import { navigationRef } from "./utils/navigationService";

export default function AppNavigation() {
  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        initialRouteName="Switch"
        screenOptions={{ headerShown: false }} // mostrar o false para ocultar header
      >
        <Stack.Screen name="Switch" component={SwitchScreen} />
        <Stack.Screen name="MoviesOf" component={MovieOfScreen} />
        <Stack.Screen name="Movie" component={MovieScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Setup" component={SetupScreen} />
        <Stack.Screen name="Movies" component={MoviesScreen} />
        <Stack.Screen name="Music" component={MusicScreen} />
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
        <Stack.Screen name="Lock" component={LockScreen} />
        <Stack.Screen name="Video" component={VideoScreen} />
        <Stack.Screen name="Ad" component={AdScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
