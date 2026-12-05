import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";

export const unstable_settings = {
  initialRouteName: "home",
};

export default function TabsLayout() {
  return (
    <NativeTabs
      blurEffect="systemChromeMaterialDark"
      backgroundColor={Platform.OS === "ios" ? undefined : "#090b14"}
      tintColor="#38bdf8"
      indicatorColor="rgba(56, 189, 248, 0.16)"
      iconColor={{ default: "#94a3b8", selected: "#38bdf8" }}
      labelStyle={{
        default: { color: "#94a3b8", fontSize: 11 },
        selected: { color: "#ffffff", fontSize: 11, fontWeight: "600" },
      }}
    >
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
          md="home"
        />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="chats">
        <NativeTabs.Trigger.Icon
          sf={{
            default: "bubble.left.and.bubble.right",
            selected: "bubble.left.and.bubble.right.fill",
          }}
          md="chat"
        />
        <NativeTabs.Trigger.Label>Chats</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon
          sf={{ default: "gearshape", selected: "gearshape.fill" }}
          md="settings"
        />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
