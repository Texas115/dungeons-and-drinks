import { useState } from 'react';
import { GameBoard } from './components/board/GameBoard.js';
import { LobbyScreen } from './components/lobby/LobbyScreen.js';
import { HowToPlayModal } from './components/modals/HowToPlayModal.js';
import { useTavernSocket } from './hooks/useSocket.js';
import { I18nProvider } from './i18n/I18nContext.js';
import { DesignShowcase } from './pages/DesignShowcase.js';
import { Toast } from './ui/Toast.js';

function AppContent() {
  const {
    connected,
    room,
    gameState,
    playerId,
    errorMsg,
    clearError,
    reactions,
    createRoom,
    joinRoom,
    leaveRoom,
    updateVariants,
    updateColor,
    updateCharacter,
    uploadFacePhoto,
    hostHidePhoto,
    startGame,
    sendAction,
    hostSkipTurn,
    hostKickPlayer,
    accuseDrunk,
    castDrunkVote,
    sendChat,
    sendReaction,
  } = useTavernSocket();

  const [rulesOpen, setRulesOpen] = useState(false);

  if (import.meta.env.DEV && window.location.pathname === '/design') {
    return <DesignShowcase />;
  }

  return (
    <>
      <Toast
        notice={
          errorMsg
            ? {
                id: 'error',
                title: 'Aviso',
                body: errorMsg,
                tone: 'danger',
              }
            : null
        }
        onDismiss={clearError}
      />

      {room && gameState && playerId ? (
        <GameBoard
          room={room}
          gameState={gameState}
          playerId={playerId}
          reactions={reactions}
          onAction={sendAction}
          onStartRematch={startGame}
          onHostSkipTurn={hostSkipTurn}
          onHostKick={hostKickPlayer}
          onHostHidePhoto={hostHidePhoto}
          onUpdateCharacter={updateCharacter}
          onAccuseDrunk={accuseDrunk}
          onVoteDrunk={castDrunkVote}
          onSendChat={sendChat}
          onSendReaction={sendReaction}
          onLeaveRoom={leaveRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <LobbyScreen
          connected={connected}
          room={room}
          playerId={playerId}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onUpdateVariants={updateVariants}
          onUpdateColor={updateColor}
          onUpdateCharacter={updateCharacter}
          onUploadFacePhoto={uploadFacePhoto}
          onStartGame={startGame}
          onLeaveRoom={leaveRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      )}

      <HowToPlayModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </>
  );
}

export function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}

export default App;
