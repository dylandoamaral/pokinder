import { LazyMotion, domAnimation } from "motion/react";
import * as motion from "motion/react-m";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "react-query";

import { useAddVote } from "../../hook/useAddVote";
import { useAfterEffect } from "../../hook/useAfterEffect";
import { useAuthentication } from "../../hook/useAuthentication";
import useShortcut from "../../hook/useShortcut";
import useToggle from "../../hook/useToggle";

import { check, drawFusions } from "../../api/pokinder";

import Heading from "../../component/atom/Heading/Heading";
import VoteButton from "../../component/atom/VoteButton/VoteButton";
import ActionMessage from "../../component/molecule/ActionMessage/ActionMessage";
import Page from "../../component/organism/Page/Page";
import ReferenceProposalModal from "../../component/organism/ReferenceProposalModal/ReferenceProposalModal";

import LoadingVoteCard from "./LoadingVoteCard";
import styles from "./Vote.module.css";
import VoteCard from "./VoteCard";
import {
  CACHED_FUSIONS,
  FOCUSED_INDEX,
  fillCarousel,
  isCarouselValid,
  isFusion,
  removeKnownFusions,
} from "./carousel";

function Vote() {
  // The number of fusions fetched from the API.
  const AMOUNT_FETCH_NEW_FUSIONS = 30;
  // The number of fusions left before triggering the API.
  const TRIGGER_FETCH_NEW_FUSIONS = 20;
  // The duration of the swipe animation.
  const SWIPE_DURATION = 0.2;
  // The space between two cards.
  const CARD_SPACE = 290 + 16;
  // The time to wait between two swipes.
  const MILLISECONDS_BETWEEN_SWIPES = 250;

  const { accountId } = useAuthentication();

  const persistKeyDate = `pokinderVoteDate=>${accountId}`;
  const persistKeyFusions = `pokinderVoteFusions=>${accountId}`;
  const persistKeyCarouselFusions = `pokinderVoteCarousselFusions=>${accountId}`;

  const { t } = useTranslation();

  const [showReferenceProposalModal, toggleReferenceProposalModal] = useToggle();

  const [lastSwipeTime, setLastSwipeTime] = useState(performance.now());
  // The vote to store at the end of the swipe, null to keep the existing one.
  const [voteType, setVoteType] = useState(null);
  // The amount of voted fusions, starting from the focused one, that can be passed without a new vote.
  const [undoneVotes, setUndoneVotes] = useState(0);
  const [absoluteIndex, setAbsoluteIndex] = useState(FOCUSED_INDEX);
  const [relativeIndex, setRelativeIndex] = useState(0);

  const [persistedFusions] = useState(getPersistedFusions);
  const shouldUsePersistedFusions = persistedFusions !== null;

  const [carouselFusions, setCarouselFusions] = useState(persistedFusions?.carousel || []);
  // NOTE: The fusions are drawn asynchronously, so they need the latest carousel and not the rendered one.
  const latestCarouselFusions = useRef(carouselFusions);
  const fusions = useRef(persistedFusions?.queue || []);
  // The last request of each voted fusion, to send its votes one after the other.
  const pendingVotes = useRef({});

  // NOTE: Ensure when using caching that the user is still connected.
  useQuery(["check"], check, { enabled: shouldUsePersistedFusions });

  // NOTE: When we change account, reload the page to avoid caching wrong data.
  useAfterEffect(() => {
    window.location.reload();
  }, [accountId]);

  function getPersistedFusions() {
    const tenMinutesInMilliseconds = 10 * 60 * 1000;
    const isOutdated = Date.now() - localStorage.getItem(persistKeyDate) > tenMinutesInMilliseconds;

    if (isOutdated) return null;

    try {
      const carousel = JSON.parse(localStorage.getItem(persistKeyCarouselFusions));
      const queue = JSON.parse(localStorage.getItem(persistKeyFusions));

      return isCarouselValid(carousel, queue) ? { carousel, queue } : null;
    } catch (error) {
      return null;
    }
  }

  function setAndPersistFusions(newFusions) {
    fusions.current = newFusions;
    localStorage.setItem(persistKeyFusions, JSON.stringify(newFusions));
    localStorage.setItem(persistKeyDate, new Date().getTime());
  }

  function setAndPersistCarouselFusions(newCarouselFusions) {
    latestCarouselFusions.current = newCarouselFusions;
    setCarouselFusions(newCarouselFusions);
    localStorage.setItem(persistKeyCarouselFusions, JSON.stringify(newCarouselFusions));
  }

  function fillAndPersistCarouselFusions(carousel, queue) {
    const filled = fillCarousel(carousel, queue);

    setAndPersistCarouselFusions(filled.carousel);
    setAndPersistFusions(filled.queue);
  }

  async function drawNewFusions() {
    // NOTE: Listed before the call, as the fusions voted meanwhile leave the carousel.
    const knownFusions = [...latestCarouselFusions.current, ...fusions.current];
    // Call the Pokinder API to fecth more fusions.
    const data = await drawFusions(AMOUNT_FETCH_NEW_FUSIONS);
    const newFusions = removeKnownFusions(data || [], knownFusions);

    if (newFusions.length > 0) {
      fillAndPersistCarouselFusions(latestCarouselFusions.current, [
        ...fusions.current,
        ...newFusions,
      ]);
    }
  }

  // NOTE: Wait for the previous vote of the fusion to be stored, otherwise its retry could replace the new one.
  function storeVote(fusionId, voteType) {
    const previousVote = pendingVotes.current[fusionId] || Promise.resolve();

    pendingVotes.current[fusionId] = previousVote
      .then(() => addVote({ fusionId, voteType }))
      .catch(() => {});
  }

  // Pass the fusion when animation is complete, and apply its vote if there is a new one.
  function onForward() {
    const previousFusion = latestCarouselFusions.current[FOCUSED_INDEX];

    if (fusions.current.length < TRIGGER_FETCH_NEW_FUSIONS && !isFetching) {
      refetchFusions();
    }

    fillAndPersistCarouselFusions(latestCarouselFusions.current.slice(1), fusions.current);
    setRelativeIndex(relativeIndex + 1);
    setUndoneVotes(Math.max(undoneVotes - 1, 0));

    if (voteType !== null) storeVote(previousFusion.id, voteType);
  }

  // Bring the last voted fusion back when animation is complete, its vote is kept until the next one.
  function onUndo() {
    fillAndPersistCarouselFusions([{}, ...latestCarouselFusions.current], fusions.current);
    setRelativeIndex(relativeIndex - 1);
    setUndoneVotes(undoneVotes + 1);
  }

  function onSwipeComplete() {
    if (focusedIndex > FOCUSED_INDEX) onForward();
    if (focusedIndex < FOCUSED_INDEX) onUndo();
  }

  // Move the cards, unless they are already moving.
  function swipe(offset) {
    // NOTE: Unlike the date, it never goes back when the clock of the device is synchronized.
    const now = performance.now();
    const isMoving = focusedIndex !== FOCUSED_INDEX;
    if (isMoving || now - lastSwipeTime <= MILLISECONDS_BETWEEN_SWIPES) return false;

    setLastSwipeTime(now);
    setAbsoluteIndex(absoluteIndex + offset);
    return true;
  }

  // Swipe the card and select the correct vote type.
  function vote(newVoteType) {
    if (!isFusion(focusedFusion) || !swipe(1)) return false;

    setVoteType(newVoteType);
    return true;
  }

  // Swipe back to the last voted fusion, the cards must be displayed as the animation applies the change.
  function undo() {
    const canUndo = [FOCUSED_INDEX - 1, FOCUSED_INDEX].every((i) => isFusion(carouselFusions[i]));

    if (canUndo) swipe(-1);
  }

  // Swipe again the fusion brought back, without changing its vote.
  function redo() {
    if (undoneVotes > 0 && swipe(1)) setVoteType(null);
  }

  useShortcut("z", undo, { withControl: true });
  useShortcut("y", redo, { withControl: true });

  const {
    refetch: refetchFusions,
    isFetching,
    isError,
  } = useQuery(["fusions"], drawNewFusions, {
    staleTime: 60 * 60 * 1000,
    cacheTime: 0,
    enabled: !shouldUsePersistedFusions,
  });

  const { mutateAsync: addVote } = useAddVote();

  const transition = {
    duration: SWIPE_DURATION,
    ease: "easeInOut",
  };

  // Animated offset to move cards.
  const absoluteOffset = (absoluteIndex - FOCUSED_INDEX) * CARD_SPACE;
  // Non animated offset to move cards back during unstacking.
  const relativeOffset = -1 * relativeIndex * CARD_SPACE;

  const focusedIndex = absoluteIndex - relativeIndex;
  const focusedFusion = carouselFusions[focusedIndex];

  function renderContent() {
    // NOTE: Don't use the focused fusion, the last vote is stored when its animation is complete.
    const hasFusion = isFusion(carouselFusions[FOCUSED_INDEX]);

    if (!hasFusion && isFetching) {
      return (
        <div className={`${styles.container} loading`}>
          <div className={styles.votes}>
            {Array.from({ length: CACHED_FUSIONS - 1 }, (_, key) => (
              <LoadingVoteCard hidden key={key} />
            ))}
            <LoadingVoteCard hasFocus />
            {Array.from({ length: CACHED_FUSIONS - 1 }, (_, key) => (
              <LoadingVoteCard key={key} />
            ))}
          </div>
          <div className={styles.buttons}>
            <VoteButton variant="downvote" disabled />
            <VoteButton variant="favorite" disabled />
            <VoteButton variant="upvote" disabled />
          </div>
        </div>
      );
    }

    if (!hasFusion) {
      return (
        <ActionMessage
          message={t(
            isError
              ? "The API is down for the moment, sorry for the inconvenience."
              : "You are all caught up, there is no new fusion to vote for at the moment.",
          )}
          action={t("Try again")}
          onClick={() => refetchFusions()}
        />
      );
    }

    return (
      <>
        <div className={styles.container}>
          <div style={{ transform: `translateX(${relativeOffset}px)` }}>
            <motion.div
              initial={false}
              animate={{ x: absoluteOffset }}
              transition={transition}
              className={styles.votes}
              onAnimationComplete={onSwipeComplete}
            >
              {carouselFusions.map((fusion, key) => (
                <VoteCard
                  key={fusion.path || key}
                  fusion={fusion}
                  transition={transition}
                  hasFocus={key === focusedIndex}
                  onReferenceButtonClick={toggleReferenceProposalModal}
                />
              ))}
            </motion.div>
          </div>
          <div className={styles.buttons}>
            <VoteButton
              variant="downvote"
              onClick={() => vote(1)}
              disabled={showReferenceProposalModal}
            />
            <VoteButton
              variant="favorite"
              onClick={() => vote(2)}
              disabled={showReferenceProposalModal}
            />
            <VoteButton
              variant="upvote"
              onClick={() => vote(0)}
              disabled={showReferenceProposalModal}
            />
          </div>
        </div>
        <ReferenceProposalModal
          isVisible={showReferenceProposalModal}
          onClose={toggleReferenceProposalModal}
          fusionId={focusedFusion.id}
          fusionPath={focusedFusion.path}
          fusionReferences={focusedFusion.references}
        />
      </>
    );
  }

  return (
    <Page
      name="Pokémon Fusion Voting"
      description="Vote on Pokémon Infinite Fusion sprites and help shape community rankings."
      noindex={false}
    >
      <Heading visuallyHidden>{t("Pokémon Fusion Voting")}</Heading>
      {/* NOTE: The votes are sent at the end of an animation, so don't wait for the ones loaded by the application. */}
      <LazyMotion features={domAnimation} strict>
        {renderContent()}
      </LazyMotion>
    </Page>
  );
}

export default Vote;
