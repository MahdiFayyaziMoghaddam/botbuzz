import Modal from "./Modal";
import { ModalProps } from "@/types/modal";
import Button from "../button/Button";

interface IRemoveConversationModal extends ModalProps {
	onConfirm?: () => void;
}

export default function RemoveConversationModal({ open = false, onClose, onConfirm }: IRemoveConversationModal) {
	return (
		<Modal open={open} onClose={onClose}>
			<div className="py-40 max-xl:py-35 max-lg:py-30 max-md:py-24 max-sm:py-20 max-xs:py-16 px-45 max-xl:px-38 max-lg:px-30 max-md:px-22 max-sm:px-18 max-xs:px-14 bg-glass-white backdrop-blur-[37px] max-lg:backdrop-blur-[25px] max-md:backdrop-blur-[18px] rounded-[2rem] max-xl:rounded-[1.6rem] max-lg:rounded-[1.2rem] max-md:rounded-[0.8rem] max-sm:rounded-[0.6rem] max-xs:rounded-[0.5rem] overflow-auto">
				<h5>Delete this conversation?</h5>
				<h6 className="text-typo-dark-gray font-semibold! mt-16 max-lg:mt-13 max-md:mt-10 max-sm:mt-7 max-xs:mt-4">
					This action will permanently remove the conversation <br /> and all its messages.{" "}
				</h6>
				<div className="flex items-center mt-32 max-xl:mt-28 max-lg:mt-24 max-md:mt-18 max-sm:mt-14 max-xs:mt-10 *:grow gap-16 max-lg:gap-13 max-md:gap-10 max-sm:gap-7 max-xs:gap-4">
					<Button variant="solid" className="bg-typo-light-gray" onClick={onClose}>
						No
					</Button>
					<Button variant="solid" onClick={onConfirm}>
						Yes
					</Button>
				</div>
			</div>
		</Modal>
	);
}
